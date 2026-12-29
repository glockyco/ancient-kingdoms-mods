using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using BuildTool.Abstractions;
using BuildTool.HotRepl;
using Xunit;

namespace BuildTool.Tests;

public class HotReplDeployerTests
{
    [Fact]
    public void Deploy_CopiesTopLevelAssembliesAndSatelliteFolders()
    {
        var root = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        var output = Path.Combine(root, "hotrepl-output");
        var mods = Path.Combine(root, "game", "Mods");
        Directory.CreateDirectory(output);
        Directory.CreateDirectory(Path.Combine(output, "cs"));

        File.WriteAllText(Path.Combine(output, "HotRepl.Host.MelonLoader.dll"), "host");
        File.WriteAllText(Path.Combine(output, "HotRepl.Core.dll"), "core");
        File.WriteAllText(Path.Combine(output, "Microsoft.CodeAnalysis.dll"), "roslyn");
        File.WriteAllText(Path.Combine(output, "HotRepl.Host.MelonLoader.deps.json"), "deps");
        File.WriteAllText(Path.Combine(output, "HotRepl.Host.MelonLoader.pdb"), "pdb");
        File.WriteAllText(Path.Combine(output, "cs", "Microsoft.CodeAnalysis.resources.dll"), "resources");

        var report = HotReplDeployer.Deploy(output, mods);

        Assert.Contains(Path.Combine(mods, "HotRepl.Host.MelonLoader.dll"), report.CopiedFiles);
        Assert.Contains(Path.Combine(mods, "HotRepl.Core.dll"), report.CopiedFiles);
        Assert.Contains(Path.Combine(mods, "Microsoft.CodeAnalysis.dll"), report.CopiedFiles);
        Assert.Contains(Path.Combine(mods, "HotRepl.Host.MelonLoader.deps.json"), report.CopiedFiles);
        Assert.Contains(Path.Combine(mods, "HotRepl.Host.MelonLoader.pdb"), report.CopiedFiles);
        Assert.True(File.Exists(Path.Combine(mods, "cs", "Microsoft.CodeAnalysis.resources.dll")));
    }

    [Fact]
    public void Deploy_RemovesStaleHotReplDependencyFilesButLeavesOtherMods()
    {
        var root = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        var output = Path.Combine(root, "hotrepl-output");
        var mods = Path.Combine(root, "game", "Mods");
        Directory.CreateDirectory(output);
        Directory.CreateDirectory(mods);

        File.WriteAllText(Path.Combine(output, "HotRepl.Host.MelonLoader.dll"), "host");
        File.WriteAllText(Path.Combine(output, "Microsoft.CodeAnalysis.dll"), "roslyn");
        File.WriteAllText(Path.Combine(mods, "System.Collections.Immutable.dll"), "stale");
        File.WriteAllText(Path.Combine(mods, "System.Reflection.Metadata.dll"), "stale");
        File.WriteAllText(Path.Combine(mods, "HotRepl.Protocol.dll"), "stale");
        File.WriteAllText(Path.Combine(mods, "HotReplCommands.dll"), "unrelated");
        File.WriteAllText(Path.Combine(mods, "MapEnhancer.dll"), "unrelated");

        HotReplDeployer.Deploy(output, mods);

        Assert.False(File.Exists(Path.Combine(mods, "System.Collections.Immutable.dll")));
        Assert.False(File.Exists(Path.Combine(mods, "System.Reflection.Metadata.dll")));
        Assert.False(File.Exists(Path.Combine(mods, "HotRepl.Protocol.dll")));
        Assert.True(File.Exists(Path.Combine(mods, "HotReplCommands.dll")));
        Assert.True(File.Exists(Path.Combine(mods, "MapEnhancer.dll")));
    }

    [Fact]
    public void Deploy_SkipsSystemFrameworkAssembliesFromHostOutput()
    {
        var root = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        var output = Path.Combine(root, "hotrepl-output");
        var mods = Path.Combine(root, "game", "Mods");
        Directory.CreateDirectory(output);

        File.WriteAllText(Path.Combine(output, "HotRepl.Host.MelonLoader.dll"), "host");
        File.WriteAllText(Path.Combine(output, "System.Memory.dll"), "framework");
        File.WriteAllText(Path.Combine(output, "System.Runtime.CompilerServices.Unsafe.dll"), "framework");

        HotReplDeployer.Deploy(output, mods);

        Assert.False(File.Exists(Path.Combine(mods, "System.Memory.dll")));
        Assert.False(File.Exists(Path.Combine(mods, "System.Runtime.CompilerServices.Unsafe.dll")));
    }

    [Fact]
    public void Deploy_RejectsMissingHostAssembly()
    {
        var root = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        var output = Path.Combine(root, "hotrepl-output");
        var mods = Path.Combine(root, "game", "Mods");
        Directory.CreateDirectory(output);

        var ex = Assert.Throws<FileNotFoundException>(() => HotReplDeployer.Deploy(output, mods));

        Assert.Contains("HotRepl.Host.MelonLoader.dll", ex.Message);
    }

    [Fact]
    public async Task Build_InvokesDotnetBuildWithHostProject()
    {
        var runner = new FakeProcessRunner();
        runner.Enqueue(new ProcessResult(0, "Build succeeded", "", TimeSpan.FromSeconds(1)));

        var root = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        var hostProjectPath = Path.Combine(root, "HotRepl.Host.MelonLoader.csproj");
        Directory.CreateDirectory(root);
        File.WriteAllText(hostProjectPath, "<Project />");
        var unityDependenciesPath = Path.Combine(
            root,
            "game",
            "MelonLoader",
            "Dependencies",
            "Il2CppAssemblyGenerator",
            "UnityDependencies");
        Directory.CreateDirectory(unityDependenciesPath);
        File.WriteAllText(Path.Combine(unityDependenciesPath, "UnityEngine.dll"), "unity");
        File.WriteAllText(Path.Combine(unityDependenciesPath, "UnityEngine.CoreModule.dll"), "core");

        var paths = new HotReplPaths(
            RepoRoot: root,
            GamePath: Path.Combine(root, "game"),
            ModsPath: Path.Combine(root, "game", "Mods"),
            MelonLoaderPath: Path.Combine(root, "game", "MelonLoader"),
            Il2CppAssembliesPath: Path.Combine(root, "game", "MelonLoader", "Il2CppAssemblies"),
            HotReplRepoPath: Path.Combine(root, "HotRepl"),
            HostProjectPath: hostProjectPath,
            HostOutputPath: Path.Combine(root, "HotRepl", "bin", "Debug", "net6.0"));

        var exit = await HotReplDeployer.BuildAsync(paths, "Debug", runner, CancellationToken.None);

        Assert.Equal(0, exit);
        Assert.Single(runner.Calls);
        var call = runner.Calls[0];
        Assert.Equal("dotnet", call.Program);
        Assert.Contains("build", call.Arguments);
        Assert.Contains(paths.HostProjectPath, call.Arguments);
        var hotReplUnityLib = Path.Combine(paths.HotReplRepoPath, "src", "HotRepl.BepInEx", "lib");
        Assert.Equal("unity", File.ReadAllText(Path.Combine(hotReplUnityLib, "UnityEngine.dll")));
        Assert.Equal("core", File.ReadAllText(Path.Combine(hotReplUnityLib, "UnityEngine.CoreModule.dll")));
    }

    [Fact]
    public void Deploy_DoesNotCopyNamotionReflectionDll()
    {
        // Regression guard: HotRepl.Core 3.0.0 internalizes Namotion.Reflection via
        // ILRepack, so it must never appear in the deployed Mods/ folder.
        // Any future ILRepack regression that re-introduces the sidecar will fail here.
        var root   = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        var output = Path.Combine(root, "hotrepl-output");
        var mods   = Path.Combine(root, "game", "Mods");
        Directory.CreateDirectory(output);

        File.WriteAllText(Path.Combine(output, "HotRepl.Host.MelonLoader.dll"), "host");
        File.WriteAllText(Path.Combine(output, "HotRepl.Core.dll"),             "core");
        File.WriteAllText(Path.Combine(output, "Newtonsoft.Json.dll"),           "json");
        File.WriteAllText(Path.Combine(output, "Fleck.dll"),                     "fleck");
        // Namotion.Reflection.dll is intentionally absent — internalized into Core

        HotReplDeployer.Deploy(output, mods);

        Assert.False(
            File.Exists(Path.Combine(mods, "Namotion.Reflection.dll")),
            "Namotion.Reflection.dll must not land in Mods/; Core 3.0.0 internalizes it.");
    }
}
