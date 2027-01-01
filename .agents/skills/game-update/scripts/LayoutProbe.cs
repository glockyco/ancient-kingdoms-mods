// Compares Il2CppInterop's Il2CppClass wrapper against the il2cpp API for a few classes and logs each field
// with "[LayoutProbe]" to MelonLoader/Latest.log, ending with the number of mismatches.
// To use it, copy this file to Il2CppInterop.Runtime/Injection/, call LayoutProbe.Run() first in
// InjectorHelpers.Setup(), set RankOffset to the offset of `rank` in the layout under test, and build
// Il2CppInterop.Runtime. Remove both before building the DLLs a loader release ships.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using Il2CppInterop.Common;
using Il2CppInterop.Runtime.Runtime;
using Microsoft.Extensions.Logging;

namespace Il2CppInterop.Runtime.Injection;

internal static unsafe class LayoutProbe
{
    [DllImport("GameAssembly", CallingConvention = CallingConvention.Cdecl)]
    private static extern int il2cpp_class_get_rank(IntPtr klass);

    [DllImport("GameAssembly", CallingConvention = CallingConvention.Cdecl)]
    private static extern bool il2cpp_class_is_inited(IntPtr klass);

    private static void Log(string message) => Logger.Instance.LogInformation("[LayoutProbe] {Message}", message);

    internal static void Run()
    {
        var targets = new (string Assembly, string Namespace, string Name)[]
        {
            ("mscorlib.dll", "System", "Object"),
            ("mscorlib.dll", "System", "String"),
            ("mscorlib.dll", "System", "Int32"),
            ("mscorlib.dll", "System", "DayOfWeek"),
            ("mscorlib.dll", "System", "ValueType"),
            ("mscorlib.dll", "System", "Exception"),
            ("mscorlib.dll", "System.Collections.Generic", "List`1"),
            ("mscorlib.dll", "System.Collections", "IEnumerator"),
            ("mscorlib.dll", "System.Collections", "ArrayList"),
            ("mscorlib.dll", "System", "Span`1"),
            ("UnityEngine.CoreModule.dll", "UnityEngine", "MonoBehaviour"),
            ("UnityEngine.CoreModule.dll", "UnityEngine", "Vector3"),
            ("Assembly-CSharp.dll", "", "Player"),
            ("Assembly-CSharp.dll", "", "Monster"),
        };
        var mismatches = 0;
        foreach (var (assembly, ns, name) in targets)
        {
            var klass = IL2CPP.GetIl2CppClass(assembly, ns, name);
            if (klass == IntPtr.Zero)
            {
                Log($"{ns}.{name}: not found");
                continue;
            }
            mismatches += Check($"{ns}.{name}", klass);
        }
        var intArray = IL2CPP.il2cpp_array_class_get(IL2CPP.GetIl2CppClass("mscorlib.dll", "System", "Int32"), 1);
        mismatches += Check("System.Int32[]", intArray);
        Log($"done, {mismatches} mismatch(es)");
    }

    private static int Check(string label, IntPtr klass)
    {
        var s = UnityVersionHandler.Wrap((Il2CppClass*)klass);
        var bad = 0;
        void Expect<T>(string field, T actual, T expected)
        {
            var ok = EqualityComparer<T>.Default.Equals(actual, expected);
            if (!ok) bad++;
            Log($"{label}.{field}: struct={actual} api={expected}{(ok ? "" : "  MISMATCH")}");
        }

        Expect("Name", Marshal.PtrToStringUTF8(s.Name), IL2CPP.il2cpp_class_get_name_(klass));
        Expect("Namespace", Marshal.PtrToStringUTF8(s.Namespace), IL2CPP.il2cpp_class_get_namespace_(klass));
        Expect("Image", (IntPtr)s.Image, IL2CPP.il2cpp_class_get_image(klass));
        Expect("Parent", (IntPtr)s.Parent, IL2CPP.il2cpp_class_get_parent(klass));
        Expect("ElementClass", (IntPtr)s.ElementClass, IL2CPP.il2cpp_class_get_element_class(klass));
        Expect("DeclaringType", (IntPtr)s.DeclaringType, IL2CPP.il2cpp_class_get_declaring_type(klass));
        Expect("Class(self)", (IntPtr)s.Class, klass);
        Expect("Flags", (int)s.Flags, IL2CPP.il2cpp_class_get_flags(klass));
        Expect("ValueType", s.ValueType, IL2CPP.il2cpp_class_is_valuetype(klass));
        Log($"{label}: ByValArg.ValueType={s.ByValArg.ValueType} ThisArg.ValueType={s.ThisArg.ValueType} ThisArg.ByRef={s.ThisArg.ByRef} ByValArg.Type={s.ByValArg.Type} ThisArg.Type={s.ThisArg.Type}");
        Expect("EnumType", s.EnumType, IL2CPP.il2cpp_class_is_enum(klass));
        Expect("IsGeneric", s.IsGeneric, IL2CPP.il2cpp_class_is_generic(klass));
        Expect("FieldCount", (uint)s.FieldCount, IL2CPP.il2cpp_class_num_fields(klass));
        Expect("Rank", (int)*((byte*)klass + RankOffset()), il2cpp_class_get_rank(klass));

        // Force initialisation through the API before reading lazily set fields.
        var iter = IntPtr.Zero;
        var firstMethod = IL2CPP.il2cpp_class_get_methods(klass, ref iter);
        Expect("Methods[0]", s.Methods == null ? IntPtr.Zero : (IntPtr)s.Methods[0], firstMethod);
        iter = IntPtr.Zero;
        var firstField = IL2CPP.il2cpp_class_get_fields(klass, ref iter);
        Expect("Fields", (IntPtr)s.Fields, firstField);
        Expect("HasReferences(api)", IL2CPP.il2cpp_class_has_references(klass), IL2CPP.il2cpp_class_has_references(klass));
        Expect("InstanceSize", (int)s.InstanceSize, IL2CPP.il2cpp_class_instance_size(klass));
        Expect("SizeInited", s.SizeInited, true);
        Expect("Initialized(api is_inited)", s.SizeInited, il2cpp_class_is_inited(klass));

        var interfaces = new List<IntPtr>();
        iter = IntPtr.Zero;
        IntPtr iface;
        while ((iface = IL2CPP.il2cpp_class_get_interfaces(klass, ref iter)) != IntPtr.Zero)
            interfaces.Add(iface);
        Log($"{label}: InterfaceCount={s.InterfaceCount} InterfaceOffsetsCount={s.InterfaceOffsetsCount} api interfaces={interfaces.Count}");
        for (var i = 0; i < Math.Max(s.InterfaceOffsetsCount, s.InterfaceCount); i++)
        {
            var pair = s.InterfaceOffsets[i];
            var apiName = i < interfaces.Count ? IL2CPP.il2cpp_class_get_name_(interfaces[i]) : "-";
            var third = *(int*)((byte*)&s.InterfaceOffsets[i] + 12);
            Log($"{label}: pair[{i}] = {IL2CPP.il2cpp_class_get_name_((IntPtr)pair.interfaceType)} @{pair.offset} +12={third}  api[{i}] = {apiName}");
        }
        var declared = new List<IntPtr>();
        for (var i = 0; i < s.InterfaceOffsetsCount; i++)
            if (*(int*)((byte*)&s.InterfaceOffsets[i] + 12) == 0) declared.Add((IntPtr)s.InterfaceOffsets[i].interfaceType);
        Expect("DeclaredInterfaces", string.Join(",", declared), string.Join(",", interfaces));
        Expect("InterfaceCounts", s.InterfaceCount, s.InterfaceOffsetsCount);

        var depth = 0;
        for (var p = klass; p != IntPtr.Zero; p = IL2CPP.il2cpp_class_get_parent(p)) depth++;
        if (s.TypeHierarchyDepth != 0) Expect("TypeHierarchyDepth", (int)s.TypeHierarchyDepth, depth);
        if (s.TypeHierarchy != null && s.TypeHierarchyDepth > 0)
            Expect("TypeHierarchy[last]", (IntPtr)s.TypeHierarchy[s.TypeHierarchyDepth - 1], klass);
        Log($"{label}: VtableCount={s.VtableCount} IsVtableInitialized={s.IsVtableInitialized} bitfield0=0x{*((byte*)klass + RankOffset() + 3):X2} bitfield1=0x{*((byte*)klass + RankOffset() + 4):X2} bitfield2=0x{*((byte*)klass + RankOffset() + 5):X2}");
        return bad;
    }

    // Offset of `rank` in the Unity 6000.6 Il2CppClass layout, which Unity 6000.7 keeps.
    private static int RankOffset() => 298;
}
