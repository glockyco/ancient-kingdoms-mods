using System;
using System.IO;
using System.Linq;
using BuildTool.References;
using Mono.Cecil;
using Mono.Cecil.Cil;
using Xunit;

namespace BuildTool.Tests;

/// <summary>Writes a small game and a mod that calls and hooks it, then checks the mod against other versions.</summary>
public sealed class ModCheckTests : IDisposable
{
    private readonly string _root = Directory.CreateTempSubdirectory().FullName;

    public void Dispose() => Directory.Delete(_root, recursive: true);

    [Fact]
    public void AcceptsTheVersionTheModWasBuiltFor()
    {
        var result = Check(player => { });

        Assert.Empty(result.Problems);
        Assert.Equal(1, result.Hooks);
        Assert.True(result.References >= 2);
    }

    [Fact]
    public void NamesARemovedMethod()
    {
        var result = Check(player => player.Methods.Remove(Method(player, "Heal")));

        Assert.Contains("Heal", Assert.Single(result.Problems));
    }

    [Fact]
    public void NamesARemovedTypeOnceForTheTypeAndOnceForItsHook()
    {
        var result = Check(player => player.Name = "Character");

        Assert.Equal(2, result.Problems.Count);
        Assert.Contains(result.Problems, problem => problem == "type Player is missing");
        Assert.Contains(result.Problems, problem => problem.Contains("hook BeforeHit"));
    }

    [Theory]
    [InlineData("rename the parameter")]
    [InlineData("change its type")]
    [InlineData("rename the method")]
    [InlineData("add an overload")]
    public void NamesAHookThatNoLongerFits(string change)
    {
        var result = Check(player =>
        {
            var hit = Method(player, "Hit");
            switch (change)
            {
                case "rename the parameter": hit.Parameters[0].Name = "damage"; break;
                case "change its type": hit.Parameters[0].ParameterType = player.Module.TypeSystem.Int64; break;
                case "rename the method": hit.Name = "Strike"; break;
                case "add an overload": player.Methods.Add(NewMethod(player.Module, "Hit", "other")); break;
            }
        });

        Assert.Contains("Player.Hit", Assert.Single(result.Problems));
    }

    [Fact]
    public void ChecksAHookThatHarmonyFindsByItsName()
    {
        var result = Check(player => Method(player, "Hit").Parameters[0].Name = "damage", attributed: false);

        Assert.Contains("Player.Hit", Assert.Single(result.Problems));
    }

    private ModCheckResult Check(Action<TypeDefinition> change, bool attributed = true)
    {
        var built = WriteGame(_root, _ => { });
        var mod = WriteMod(built, attributed);
        var installed = Directory.CreateDirectory(Path.Combine(_root, "installed")).FullName;
        WriteGame(installed, change);
        return ModCheck.Run(mod, installed);
    }

    private static string WriteGame(string directory, Action<TypeDefinition> change)
    {
        using var assembly = NewAssembly("Game");
        var module = assembly.MainModule;
        var player = NewType(module, "Player");
        player.Methods.Add(NewMethod(module, "Hit", "amount"));
        player.Methods.Add(NewMethod(module, "Heal", "amount"));
        change(player);
        var path = Path.Combine(directory, "Game.dll");
        assembly.Write(path);
        return path;
    }

    private string WriteMod(string gamePath, bool attributed)
    {
        using var game = AssemblyDefinition.ReadAssembly(gamePath);
        var player = game.MainModule.GetType("Player");
        using var assembly = NewAssembly("Mod");
        var module = assembly.MainModule;

        // Harmony's attributes, found by name only.
        var patch = NewType(module, "HarmonyPatch");
        var constructor = new MethodDefinition(".ctor", MethodAttributes.Public | MethodAttributes.SpecialName | MethodAttributes.RTSpecialName, module.TypeSystem.Void);
        constructor.Parameters.Add(new ParameterDefinition(module.ImportReference(typeof(Type))));
        constructor.Parameters.Add(new ParameterDefinition(module.TypeSystem.String));
        constructor.Body.Instructions.Add(Instruction.Create(OpCodes.Ret));
        patch.Methods.Add(constructor);
        var prefix = NewType(module, "HarmonyPrefix");
        var prefixConstructor = new MethodDefinition(".ctor", constructor.Attributes, module.TypeSystem.Void);
        prefixConstructor.Body.Instructions.Add(Instruction.Create(OpCodes.Ret));
        prefix.Methods.Add(prefixConstructor);

        var hook = NewType(module, "BeforeHit");
        var target = new CustomAttribute(constructor);
        target.ConstructorArguments.Add(new CustomAttributeArgument(module.ImportReference(typeof(Type)), module.ImportReference(player)));
        target.ConstructorArguments.Add(new CustomAttributeArgument(module.TypeSystem.String, "Hit"));
        hook.CustomAttributes.Add(target);
        var method = NewMethod(module, "Prefix", "amount");
        if (attributed) method.CustomAttributes.Add(new CustomAttribute(prefixConstructor));
        method.Body.Instructions.Insert(0, Instruction.Create(OpCodes.Ldc_I4_1));
        method.Body.Instructions.Insert(1, Instruction.Create(OpCodes.Call, module.ImportReference(Method(player, "Heal"))));
        hook.Methods.Add(method);

        var path = Path.Combine(_root, "Mod.dll");
        assembly.Write(path);
        return path;
    }

    private static MethodDefinition Method(TypeDefinition type, string name) => type.Methods.Single(method => method.Name == name);

    private static AssemblyDefinition NewAssembly(string name) =>
        AssemblyDefinition.CreateAssembly(new AssemblyNameDefinition(name, new Version(1, 0)), name, ModuleKind.Dll);

    private static TypeDefinition NewType(ModuleDefinition module, string name)
    {
        var type = new TypeDefinition("", name, TypeAttributes.Public | TypeAttributes.Class, module.TypeSystem.Object);
        module.Types.Add(type);
        return type;
    }

    private static MethodDefinition NewMethod(ModuleDefinition module, string name, string parameter)
    {
        var method = new MethodDefinition(name, MethodAttributes.Public | MethodAttributes.Static, module.TypeSystem.Void);
        method.Parameters.Add(new ParameterDefinition(parameter, ParameterAttributes.None, module.TypeSystem.Int32));
        method.Body.Instructions.Add(Instruction.Create(OpCodes.Ret));
        return method;
    }
}
