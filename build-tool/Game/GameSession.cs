using System;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using BuildTool.Abstractions;
using BuildTool.Configuration;
using BuildTool.HotRepl;
using BuildTool.Output;

namespace BuildTool.Game;

/// <summary>Why a session could not reach the point of running its work.</summary>
internal sealed record GameSessionFailure(int ExitCode, string Message);

/// <summary>
/// Result of a session: either the work's own result, or why the session failed before or
/// during it.
/// </summary>
internal sealed record GameSessionOutcome<T>(T? Work, GameSessionFailure? Failure)
{
    public bool Ok => Failure is null;
}

internal sealed record GameSessionRequest
{
    /// <summary>Ask Steam to bring the game current before launching.</summary>
    public bool RunSteamUpdate { get; init; }

    /// <summary>What the session is for, used in the banner it prints.</summary>
    public required string Purpose { get; init; }
}

/// <summary>
/// Launches the game and runs one piece of work against the running host, then shuts down.
/// </summary>
/// <remarks>
/// Some MelonLoader start-up failures never reach the runtime host, so the work races the
/// game log: whichever finishes first decides the outcome. Without that, a failed start-up
/// would appear as a readiness timeout minutes later instead of the error it was.
/// </remarks>
internal sealed class GameSession
{
    private static readonly TimeSpan CleanupTimeout = TimeSpan.FromSeconds(2);
    private static readonly TimeSpan EndpointProbeTimeout = TimeSpan.FromSeconds(2);

    private readonly LocalConfig _config;
    private readonly IProcessRunner _runner;
    private readonly Func<Uri, CancellationToken, Task<bool>> _endpointAnswers;
    private readonly Func<string, bool> _relevantProcessExists;

    internal GameSession(
        LocalConfig config,
        IProcessRunner runner,
        Func<Uri, CancellationToken, Task<bool>>? endpointAnswers = null,
        Func<string, bool>? relevantProcessExists = null)
    {
        _config = config;
        _runner = runner;
        _endpointAnswers = endpointAnswers ?? ((endpoint, cancellationToken) =>
            HotReplEndpointProbe.AnswersAsync(
                endpoint, TimeSpan.FromSeconds(1), cancellationToken));
        _relevantProcessExists = relevantProcessExists ?? GameProcesses.HasRelevantProcess;
    }

    internal async Task<GameSessionOutcome<T>> RunAsync<T>(
        GameSessionRequest request,
        Func<CancellationToken, Task<T>> work,
        CancellationToken cancellationToken)
    {
        var gameExe = Path.Combine(_config.GamePath, "ancientkingdoms.exe");
        if (!File.Exists(gameExe))
            return Failed<T>(ExitCodes.Unreachable,
                $"Game executable not found at: {gameExe}");

        if (!Uri.TryCreate(_config.HotReplEndpoint, UriKind.Absolute, out var endpoint))
            return Failed<T>(ExitCodes.InvalidUsage,
                $"HotRepl endpoint is not an absolute URI: {_config.HotReplEndpoint}");

        SessionOwnership? ownership = null;
        CancellationTokenSource? gameCts = null;
        CancellationTokenSource? logCts = null;
        CancellationTokenSource? workCts = null;
        Task<ProcessResult>? gameTask = null;
        Task<string?>? logTask = null;
        Task<T>? workTask = null;
        GameSessionFailure? failure = null;
        T? result = default;
        var gameLaunchAttempted = false;
        var sessionToken = Guid.NewGuid().ToString("N");

        try
        {
            cancellationToken.ThrowIfCancellationRequested();

            var initialEndpointFailure = await RefuseIfOccupiedAsync(
                endpoint, cancellationToken, checkProcess: true);
            if (initialEndpointFailure is not null)
                return new GameSessionOutcome<T>(default, initialEndpointFailure);

            try
            {
                ownership = SessionOwnership.Acquire(_config.GamePath, endpoint);
            }
            catch (SessionOwnership.SessionLockBusyException exception)
            {
                return Failed<T>(ExitCodes.ResourceConflict,
                    $"The game installation or runtime endpoint is already owned: {exception.Path}");
            }
            catch (UnauthorizedAccessException exception)
            {
                return Failed<T>(ExitCodes.PermissionFailed,
                    $"Could not acquire game session ownership: {exception.Message}");
            }
            catch (IOException exception)
            {
                return Failed<T>(ExitCodes.InvalidUsage,
                    $"Could not validate game session ownership: {exception.Message}");
            }

            // The first probe and lock acquisition are separate operations. This second probe
            // closes the race where another process answers while this session takes its locks.
            var ownershipFailure = await RefuseIfOccupiedAsync(
                endpoint, cancellationToken, checkProcess: true);
            if (ownershipFailure is not null)
            {
                failure = ownershipFailure;
                goto FinishSession;
            }

            if (request.RunSteamUpdate)
            {
                var updateResult = await UpdateCommandBridge(cancellationToken);
                if (updateResult != ExitCodes.Success)
                {
                    failure = Failed<T>(updateResult, "Steam update did not complete.").Failure;
                    goto FinishSession;
                }
            }

            var preLaunchFailure = await RefuseIfOccupiedAsync(
                endpoint, cancellationToken, checkProcess: true);
            if (preLaunchFailure is not null)
            {
                failure = preLaunchFailure;
                goto FinishSession;
            }
            cancellationToken.ThrowIfCancellationRequested();

            ProcessRequest launch;
            try
            {
                launch = AddSessionToken(
                    WineEnvironment.BuildLaunchRequest(_config, Array.Empty<string>()), sessionToken);
            }
            catch (InvalidOperationException exception)
            {
                failure = Failed<T>(ExitCodes.InvalidUsage, exception.Message).Failure;
                goto FinishSession;
            }

            var logPath = TruncateLog();

            Console.WriteLine($"Launching game for {request.Purpose}...");
            Console.WriteLine($"  Game:   {_config.GamePath}");
            Console.WriteLine($"  HotRepl: {_config.HotReplEndpoint}");
            Console.WriteLine();

            gameCts = new CancellationTokenSource();
            try
            {
                gameLaunchAttempted = true;
                gameTask = _runner.RunAsync(launch, gameCts.Token);
            }
            catch (Exception exception)
            {
                failure = Failed<T>(ExitCodes.CommandFailed,
                    $"failed to launch game: {exception.Message}").Failure;
                goto FinishSession;
            }

            if (gameTask.IsCompleted)
            {
                failure = cancellationToken.IsCancellationRequested
                    ? Failed<T>(ExitCodes.Cancelled, $"{request.Purpose} was cancelled.").Failure
                    : await ProcessExitFailureAsync(gameTask, request.Purpose);
                goto FinishSession;
            }

            logCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            logTask = StreamLogAndDetectFatalAsync(logPath, logCts.Token);

            workCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            workTask = work(workCts.Token);
            var cancellationTask = Task.Delay(Timeout.InfiniteTimeSpan, workCts.Token);
            var finished = await Task.WhenAny(workTask, logTask, gameTask, cancellationTask);

            if (finished == cancellationTask)
            {
                failure = Failed<T>(ExitCodes.Cancelled, $"{request.Purpose} was cancelled.").Failure;
            }
            else if (finished == gameTask)
            {
                failure = cancellationToken.IsCancellationRequested
                    ? Failed<T>(ExitCodes.Cancelled, $"{request.Purpose} was cancelled.").Failure
                    : await ProcessExitFailureAsync(gameTask, request.Purpose);
            }
            else if (finished == logTask)
            {
                var fatal = await logTask;
                failure = cancellationToken.IsCancellationRequested
                    ? Failed<T>(ExitCodes.Cancelled, $"{request.Purpose} was cancelled.").Failure
                    : fatal is null
                        ? Failed<T>(ExitCodes.ReadinessFailed,
                            "The game log stream stopped before HotRepl became ready.").Failure
                        : new GameSessionFailure(ExitCodes.ReadinessFailed, fatal);
            }
            else
            {
                try
                {
                    result = await workTask;
                }
                catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
                {
                    failure = Failed<T>(ExitCodes.Cancelled, $"{request.Purpose} was cancelled.").Failure;
                }
                catch (Exception exception)
                {
                    failure = Failed<T>(ExitCodes.Internal,
                        $"{request.Purpose} failed: {exception.GetType().Name}: {exception.Message}").Failure;
                }
            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            failure = Failed<T>(ExitCodes.Cancelled, $"{request.Purpose} was cancelled.").Failure;
        }
        catch (Exception exception)
        {
            failure = Failed<T>(ExitCodes.Internal,
                $"{request.Purpose} failed: {exception.GetType().Name}: {exception.Message}").Failure;
        }
        finally
        {
            workCts?.Cancel();
            logCts?.Cancel();

            failure = await ObserveCleanupTaskAsync(
                workTask, "session work", failure, ignoreCancellation: true,
                timeout: TimeSpan.FromSeconds(8));
            gameCts?.Cancel();
            failure = await ObserveCleanupTaskAsync(
                logTask, "game log", failure, ignoreCancellation: true);
            failure = await ObserveGameTaskAsync(gameTask, gameLaunchAttempted, failure);

            if (ownership is not null)
                failure = await VerifyRuntimeReleaseAsync(
                    endpoint, failure, gameLaunchAttempted ? sessionToken : null);

            if (ownership is not null)
            {
                try
                {
                    ownership.Dispose();
                }
                catch (Exception exception)
                {
                    failure = AddFailure(failure, ExitCodes.Internal,
                        $"Could not release game session ownership: {exception.Message}");
                }
            }
            workCts?.Dispose();
            logCts?.Dispose();
            gameCts?.Dispose();
        }

    FinishSession:
        Console.WriteLine("---");
        Console.WriteLine();
        return new GameSessionOutcome<T>(result, failure);
    }

    private async Task<GameSessionFailure?> RefuseIfOccupiedAsync(
        Uri endpoint,
        CancellationToken cancellationToken,
        bool checkProcess)
    {
        bool answers;
        try
        {
            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeoutCts.CancelAfter(EndpointProbeTimeout);
            answers = await _endpointAnswers(endpoint, timeoutCts.Token)
                .WaitAsync(EndpointProbeTimeout, timeoutCts.Token);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (OperationCanceledException exception)
        {
            return new GameSessionFailure(ExitCodes.ReadinessFailed,
                $"Could not determine whether the runtime endpoint is free: {exception.Message}");
        }
        catch (TimeoutException exception)
        {
            return new GameSessionFailure(ExitCodes.ReadinessFailed,
                $"Could not determine whether the runtime endpoint is free: {exception.Message}");
        }
        catch (Exception exception)
        {
            return new GameSessionFailure(ExitCodes.CommandFailed,
                $"Could not determine whether the runtime endpoint is free: {exception.Message}");
        }

        if (answers)
            return new GameSessionFailure(
                ExitCodes.CommandFailed,
                $"Another game instance already answers the runtime endpoint at {endpoint}. "
                + "Quit that instance before launching this session.");

        if (checkProcess && _relevantProcessExists(_config.GamePath))
            return new GameSessionFailure(
                ExitCodes.ResourceConflict,
                $"A relevant game process is already running for installation {_config.GamePath}.");

        return null;
    }

    private async Task<int> UpdateCommandBridge(CancellationToken cancellationToken)
        => await Commands.UpdateCommand.RunSteamUpdateAsync(_config, _runner, cancellationToken);

    /// <summary>Empties the log so streaming shows only this session.</summary>
    private string TruncateLog()
    {
        var logPath = Path.Combine(_config.MelonLoaderPath, "Latest.log");
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(logPath)!);
            File.WriteAllText(logPath, string.Empty);
        }
        catch (Exception exception)
        {
            Console.WriteLine($"Warning: Could not truncate log: {exception.Message}");
        }

        return logPath;
    }

    private static ProcessRequest AddSessionToken(ProcessRequest launch, string sessionToken)
    {
        string[] arguments = [.. launch.Arguments, GameProcesses.SessionArgument(sessionToken)];
        return launch with { Arguments = arguments };
    }

    private static GameSessionOutcome<T> Failed<T>(int exitCode, string message)
        => new(default, new GameSessionFailure(exitCode, message));

    private static GameSessionFailure AddFailure(
        GameSessionFailure? existing,
        int exitCode,
        string detail)
    {
        if (existing is null)
            return new GameSessionFailure(exitCode, detail);

        return existing with { Message = $"{existing.Message} Cleanup: {detail}" };
    }

    private async Task<GameSessionFailure?> VerifyRuntimeReleaseAsync(
        Uri endpoint,
        GameSessionFailure? failure,
        string? ownedSessionToken)
    {
        try
        {
            if (await WaitForRuntimeReleaseAsync(endpoint, TimeSpan.FromSeconds(30)))
                return failure;
            if (ownedSessionToken is not null)
            {
                GameProcesses.StopOwnedProcesses(ownedSessionToken);
                if (await WaitForRuntimeReleaseAsync(endpoint, TimeSpan.FromSeconds(5)))
                    return failure;
            }
            return AddFailure(failure, ExitCodes.Internal,
                $"The runtime endpoint or game process remained occupied after shutdown at {endpoint}.");
        }
        catch (Exception exception)
        {
            return AddFailure(failure, ExitCodes.Internal,
                $"Could not verify runtime release at {endpoint}: {exception.Message}");
        }
    }

    private async Task<bool> WaitForRuntimeReleaseAsync(Uri endpoint, TimeSpan timeout)
    {
        using var deadline = new CancellationTokenSource(timeout);
        try
        {
            while (true)
            {
                var answers = await _endpointAnswers(endpoint, deadline.Token).WaitAsync(deadline.Token);
                if (!answers && !_relevantProcessExists(_config.GamePath)) return true;
                await Task.Delay(TimeSpan.FromMilliseconds(100), deadline.Token);
            }
        }
        catch (OperationCanceledException) when (deadline.IsCancellationRequested)
        {
            return false;
        }
    }

    private static async Task<GameSessionFailure?> ObserveCleanupTaskAsync(
        Task? task,
        string name,
        GameSessionFailure? failure,
        bool ignoreCancellation,
        TimeSpan? timeout = null)
    {
        if (task is null)
            return failure;

        try
        {
            await task.WaitAsync(timeout ?? CleanupTimeout);
            return failure;
        }
        catch (OperationCanceledException) when (ignoreCancellation)
        {
            return failure;
        }
        catch (TimeoutException)
        {
            return AddFailure(failure, ExitCodes.Internal,
                $"{name} did not stop before cleanup timed out.");
        }
        catch (Exception exception)
        {
            return AddFailure(failure, ExitCodes.Internal,
                $"{name} faulted during cleanup: {exception.GetType().Name}: {exception.Message}");
        }
    }

    private static async Task<GameSessionFailure?> ObserveGameTaskAsync(
        Task<ProcessResult>? gameTask,
        bool launchAttempted,
        GameSessionFailure? failure)
    {
        if (gameTask is null)
            return launchAttempted
                ? AddFailure(failure, ExitCodes.Internal,
                    "The owned game process task was not created after launch was attempted.")
                : failure;

        try
        {
            await gameTask.WaitAsync(CleanupTimeout);
            return failure;
        }
        catch (OperationCanceledException)
        {
            return failure;
        }
        catch (TimeoutException)
        {
            return AddFailure(failure, ExitCodes.Internal,
                "The owned game process did not stop before cleanup timed out.");
        }
        catch (Exception exception)
        {
            return AddFailure(failure, ExitCodes.Internal,
                $"The owned game process faulted during cleanup: {exception.GetType().Name}: {exception.Message}");
        }
    }

    private static async Task<GameSessionFailure> ProcessExitFailureAsync(
        Task<ProcessResult> gameTask,
        string purpose)
    {
        try
        {
            var result = await gameTask;
            var detail = string.IsNullOrWhiteSpace(result.StandardError)
                ? string.Empty
                : $" Error: {result.StandardError.Trim()}";
            return new GameSessionFailure(
                ExitCodes.CommandFailed,
                $"The game process exited before {purpose} completed with code {result.ExitCode}.{detail}");
        }
        catch (OperationCanceledException exception)
        {
            return new GameSessionFailure(
                ExitCodes.CommandFailed,
                $"The game process stopped before {purpose} completed: {exception.Message}");
        }
        catch (Exception exception)
        {
            return new GameSessionFailure(
                ExitCodes.Internal,
                $"The game process faulted before {purpose} completed: {exception.GetType().Name}: {exception.Message}");
        }
    }

    /// <summary>Echoes the game log and returns the first fatal start-up error in it.</summary>
    private static async Task<string?> StreamLogAndDetectFatalAsync(
        string logPath, CancellationToken cancellationToken)
    {
        var stream = new LogStream(logPath, TimeSpan.FromMilliseconds(100));
        var recentLog = string.Empty;
        await foreach (var chunk in stream.ReadAsync(cancellationToken))
        {
            Console.Write(chunk);
            recentLog = recentLog.Length + chunk.Length > 8192
                ? string.Concat(recentLog, chunk)[^8192..]
                : string.Concat(recentLog, chunk);

            var fatal = TryDetectFatalMelonLoaderError(recentLog);
            if (fatal is not null)
                return fatal;
        }

        return null;
    }

    private static string? TryDetectFatalMelonLoaderError(string logText)
    {
        const string guidance = "The Pocket Compendium update code builds this archive from the game's "
            + "server folder when it ships the same Unity version as the game. If it does not, the game "
            + "starts without mods. Check the [Pocket_Compendium_Updater] lines in MelonLoader/Latest.log "
            + "for the reason.";

        if (logText.Contains("UnityDependencies_", StringComparison.OrdinalIgnoreCase)
            && logText.Contains("does not Exist!", StringComparison.OrdinalIgnoreCase))
        {
            var match = Regex.Match(logText, @"UnityDependencies_[^\\/\s]+\.zip",
                RegexOptions.IgnoreCase);
            var dependency = match.Success ? match.Value : "UnityDependencies_*.zip";
            return "MelonLoader failed before HotRepl startup: missing Unity dependency "
                + $"{dependency}. {guidance}";
        }

        if (logText.Contains("Failed to Process UnityDependencies", StringComparison.OrdinalIgnoreCase))
        {
            return "MelonLoader failed before HotRepl startup while processing the UnityDependencies_*.zip "
                + $"archive. {guidance}";
        }

        return null;
    }
}
