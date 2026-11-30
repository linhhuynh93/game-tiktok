// Giant hand look, inspired by Quest hand tracking: soft wrapped skin lighting,
// a bright fresnel rim and an inverted-hull outline (HDR, so Bloom makes it glow).
Shader "TinySiege/HandSkin"
{
    Properties
    {
        _BaseColor ("Skin", Color) = (0.93, 0.74, 0.6, 1)
        _SubsurfaceColor ("Subsurface Tint", Color) = (0.9, 0.35, 0.25, 1)
        _Wrap ("Light Wrap", Range(0, 1)) = 0.4
        _Smoothness ("Smoothness", Range(0, 1)) = 0.45
        _RimColor ("Rim", Color) = (1, 1, 1, 1)
        _RimPower ("Rim Power", Range(0.5, 8)) = 3.5
        _RimIntensity ("Rim Intensity", Range(0, 8)) = 1.6
        _OutlineColor ("Outline", Color) = (1, 1, 1, 1)
        _OutlineWidth ("Outline Width (world)", Range(0, 0.1)) = 0.016
        _OutlineIntensity ("Outline Intensity (HDR)", Range(0, 10)) = 2.5
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "RenderPipeline" = "UniversalPipeline" "Queue" = "Geometry" }

        HLSLINCLUDE
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

        CBUFFER_START(UnityPerMaterial)
            half4 _BaseColor;
            half4 _SubsurfaceColor;
            half _Wrap;
            half _Smoothness;
            half4 _RimColor;
            half _RimPower;
            half _RimIntensity;
            half4 _OutlineColor;
            float _OutlineWidth;
            half _OutlineIntensity;
        CBUFFER_END
        ENDHLSL

        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode" = "UniversalForward" }

            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma multi_compile_fog
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; };
            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                float3 normalWS : TEXCOORD1;
                half fog : TEXCOORD2;
            };

            Varyings Vert(Attributes i)
            {
                Varyings o;
                VertexPositionInputs p = GetVertexPositionInputs(i.positionOS.xyz);
                o.positionCS = p.positionCS;
                o.positionWS = p.positionWS;
                o.normalWS = TransformObjectToWorldNormal(i.normalOS);
                o.fog = ComputeFogFactor(p.positionCS.z);
                return o;
            }

            half4 Frag(Varyings i) : SV_Target
            {
                float3 n = normalize(i.normalWS);
                float3 v = GetWorldSpaceNormalizeViewDir(i.positionWS);
                Light light = GetMainLight(TransformWorldToShadowCoord(i.positionWS));
                half shadow = light.shadowAttenuation;

                half ndl = dot(n, light.direction);
                half wrapped = saturate((ndl + _Wrap) / (1.0h + _Wrap));
                // Light bleeding through skin near the terminator reads as warm/red.
                half scatter = saturate(wrapped - saturate(ndl)) * 0.6h;
                half3 direct = light.color * (wrapped * shadow);
                half3 diffuse = _BaseColor.rgb * (direct + SampleSH(n)) + _SubsurfaceColor.rgb * scatter * light.color;

                float3 h = normalize(light.direction + v);
                half specPow = exp2(10.0h * _Smoothness + 1.0h);
                half spec = pow(saturate(dot(n, h)), specPow) * _Smoothness * 0.35h * shadow;

                half rim = pow(1.0h - saturate(dot(n, v)), _RimPower) * _RimIntensity;
                half3 color = diffuse + spec * light.color + _RimColor.rgb * rim;
                color = MixFog(color, i.fog);
                return half4(color, 1);
            }
            ENDHLSL
        }

        // Inverted hull outline, pushed out along world normals (works on non-uniformly scaled parts).
        Pass
        {
            Name "Outline"
            Tags { "LightMode" = "SRPDefaultUnlit" }
            Cull Front

            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag

            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; };
            struct Varyings { float4 positionCS : SV_POSITION; };

            Varyings Vert(Attributes i)
            {
                Varyings o;
                float3 posWS = TransformObjectToWorld(i.positionOS.xyz);
                float3 nWS = normalize(TransformObjectToWorldNormal(i.normalOS));
                o.positionCS = TransformWorldToHClip(posWS + nWS * _OutlineWidth);
                return o;
            }

            half4 Frag(Varyings i) : SV_Target
            {
                return half4(_OutlineColor.rgb * _OutlineIntensity, 1);
            }
            ENDHLSL
        }

        UsePass "Universal Render Pipeline/Lit/ShadowCaster"
        UsePass "Universal Render Pipeline/Lit/DepthOnly"
        UsePass "Universal Render Pipeline/Lit/DepthNormals"
    }

    FallBack "Hidden/Universal Render Pipeline/FallbackError"
}
