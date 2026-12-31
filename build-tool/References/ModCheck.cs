using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Mono.Cecil;

namespace BuildTool.References;

/// <summary>What a check of one mod against one game version looked at, and what the version lacks.</summary>
public sealed record ModCheckResult(int References, int Hooks, IReadOnlyList<string> Problems);

/// <summary>
/// Checks that a built mod still fits a game version: every game type, method and field its code names
/// exists, and every Harmony hook declared by attribute finds exactly one method whose parameters it can
/// take. It cannot see objects the mod looks up by name in the game's interface, hooks applied without an
/// attribute, or a method that still exists but does something else.
/// </summary>
public static class ModCheck
{
    public static ModCheckResult Run(string modPath, string referencesDirectory)
    {
        using var resolver = new ReferenceResolver(referencesDirectory);
        using var module = ModuleDefinition.ReadModule(modPath, new ReaderParameters { AssemblyResolver = resolver });
        var problems = new List<string>();

        int references = 0;
        foreach (var type in module.GetTypeReferences().Where(resolver.IsGame))
        {
            references++;
            if (Resolve(type) == null) problems.Add($"type {type.FullName} is missing");
        }

        foreach (var member in module.GetMemberReferences().Where(member => resolver.IsGame(member.DeclaringType)))
        {
            references++;
            // A member of a missing type is no second problem.
            if (Resolve(member.DeclaringType) == null) continue;
            if (Resolve(member) == null) problems.Add($"{member.FullName} is missing");
        }

        int hooks = 0;
        foreach (var type in module.GetTypes())
        {
            foreach (var attribute in type.CustomAttributes.Where(IsHook))
            {
                hooks++;
                CheckHook(type, attribute, problems);
            }
        }

        return new ModCheckResult(references, hooks, problems);
    }

    private static bool IsHook(CustomAttribute attribute) =>
        attribute.AttributeType.Name == "HarmonyPatch"
        && attribute.ConstructorArguments is [{ Value: TypeReference }, { Value: string }, ..];

    private static void CheckHook(TypeDefinition patch, CustomAttribute attribute, List<string> problems)
    {
        var target = (TypeReference)attribute.ConstructorArguments[0].Value;
        var name = (string)attribute.ConstructorArguments[1].Value;
        var methods = Resolve(target)?.Methods.Where(method => method.Name == name).ToList() ?? new List<MethodDefinition>();
        if (methods.Count != 1)
        {
            problems.Add($"hook {patch.FullName}: {target.Name}.{name} has {methods.Count} matches instead of 1");
            return;
        }

        var method = methods[0];
        foreach (var parameter in patch.Methods.Where(IsPatchMethod).SelectMany(candidate => candidate.Parameters))
        {
            var wanted = parameter.ParameterType is ByReferenceType reference ? reference.ElementType : parameter.ParameterType;
            string? given = parameter.Name switch
            {
                "__instance" or "__state" or "__runOriginal" => wanted.FullName,
                "__result" => method.ReturnType.FullName,
                _ => Parameter(method, parameter.Name)?.ParameterType.FullName,
            };
            if (given != wanted.FullName)
                problems.Add($"hook {patch.FullName}: {target.Name}.{name} gives {given ?? "nothing"} for {wanted.FullName} {parameter.Name}");
        }
    }

    // Harmony also takes a method for a hook by its name alone.
    private static bool IsPatchMethod(MethodDefinition method) =>
        method.Name is "Prefix" or "Postfix" or "Finalizer"
        || method.CustomAttributes.Any(attribute => attribute.AttributeType.Name is "HarmonyPrefix" or "HarmonyPostfix" or "HarmonyFinalizer");

    // Harmony hands a parameter over by its name, or by its position as __0, __1 and so on.
    private static ParameterDefinition? Parameter(MethodDefinition method, string name) =>
        name.StartsWith("__", StringComparison.Ordinal) && int.TryParse(name[2..], out int index)
            ? index < method.Parameters.Count ? method.Parameters[index] : null
            : method.Parameters.FirstOrDefault(parameter => parameter.Name == name);

    private static TypeDefinition? Resolve(TypeReference type)
    {
        try { return type.Resolve(); }
        catch (AssemblyResolutionException) { return null; }
    }

    private static object? Resolve(MemberReference member)
    {
        try
        {
            return member switch
            {
                MethodReference method => method.Resolve(),
                FieldReference field => field.Resolve(),
                _ => member,
            };
        }
        catch (AssemblyResolutionException)
        {
            return null;
        }
    }

    /// <summary>Finds the game's assemblies in one folder and nowhere else, never those of this computer's .NET.</summary>
    private sealed class ReferenceResolver : BaseAssemblyResolver
    {
        private readonly Dictionary<string, AssemblyDefinition> _loaded = new(StringComparer.Ordinal);
        private readonly string _directory;

        public ReferenceResolver(string directory)
        {
            _directory = directory;
            foreach (var known in GetSearchDirectories()) RemoveSearchDirectory(known);
            AddSearchDirectory(directory);
        }

        public bool IsGame(TypeReference type) =>
            type.GetElementType().Scope is { } scope && File.Exists(Path.Combine(_directory, scope.Name + ".dll"));

        public override AssemblyDefinition Resolve(AssemblyNameReference name, ReaderParameters parameters)
        {
            if (_loaded.TryGetValue(name.Name, out var assembly)) return assembly;
            var path = Path.Combine(_directory, name.Name + ".dll");
            if (!File.Exists(path)) throw new AssemblyResolutionException(name);
            return _loaded[name.Name] = AssemblyDefinition.ReadAssembly(path, new ReaderParameters { AssemblyResolver = this });
        }

        protected override void Dispose(bool disposing)
        {
            foreach (var assembly in _loaded.Values) assembly.Dispose();
            base.Dispose(disposing);
        }
    }
}
