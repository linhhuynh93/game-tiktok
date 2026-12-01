// Invisible table top for the real-photo mode: draws only the shadows that units, the castle
// and the hand cast onto it, so they sit on the photographed table.
Shader "TinySiege/ShadowCatcher"
{
    Properties
    {
        _ShadowColor ("Shadow Color (A = strength)", Color) = (0.05, 0.03, 0.02, 0.6)
    }

    SubShader
    {
        Tags { "RenderType" = "Transparent" "Queue" = "Transparent-100" "RenderPipeline" = "UniversalPipeline" }
        Blend SrcAlpha OneMinusSrcAlpha
        ZWrite Off

        Pass
        {
            Name "ShadowCatcher"
            Tags { "LightMode" = "UniversalForward" }

            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            CBUFFER_START(UnityPerMaterial)
                half4 _ShadowColor;
            CBUFFER_END

            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; };
            struct Varyings { float4 positionCS : SV_POSITION; float3 positionWS : TEXCOORD0; float3 normalWS : TEXCOORD1; };

            Varyings Vert(Attributes i)
            {
                Varyings o;
                VertexPositionInputs p = GetVertexPositionInputs(i.positionOS.xyz);
                o.positionCS = p.positionCS;
                o.positionWS = p.positionWS;
                o.normalWS = TransformObjectToWorldNormal(i.normalOS);
                return o;
            }

            half4 Frag(Varyings i) : SV_Target
            {
                // Only the top face catches shadows; the sides stay invisible.
                if (i.normalWS.y < 0.5) return 0;
                Light l = GetMainLight(TransformWorldToShadowCoord(i.positionWS));
                half shadow = 1.0h - l.shadowAttenuation;
                return half4(_ShadowColor.rgb, shadow * _ShadowColor.a);
            }
            ENDHLSL
        }
    }
}
