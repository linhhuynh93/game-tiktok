// Animated spawn portal: dark swirling water in the middle, glowing cyan rim.
// Uses object-space XZ (unit disc, e.g. a flattened cylinder of diameter 1),
// so it doesn't depend on the mesh UVs.
Shader "TinySiege/Portal"
{
    Properties
    {
        _DeepColor ("Deep", Color) = (0.01, 0.06, 0.18, 1)
        _MidColor ("Mid", Color) = (0.05, 0.35, 0.75, 1)
        _RimColor ("Rim (HDR)", Color) = (0.35, 1.6, 2.4, 1)
        _SwirlSpeed ("Swirl Speed", Float) = 0.6
        _SwirlTwist ("Swirl Twist", Float) = 5
        _RippleSpeed ("Ripple Speed", Float) = 1.4
        _RimWidth ("Rim Width", Range(0.01, 0.4)) = 0.12
    }

    SubShader
    {
        Tags { "RenderType" = "Transparent" "Queue" = "Transparent-10" "RenderPipeline" = "UniversalPipeline" }
        Blend SrcAlpha OneMinusSrcAlpha
        ZWrite Off

        Pass
        {
            Name "Portal"
            Tags { "LightMode" = "UniversalForward" }

            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            CBUFFER_START(UnityPerMaterial)
                half4 _DeepColor;
                half4 _MidColor;
                half4 _RimColor;
                float _SwirlSpeed;
                float _SwirlTwist;
                float _RippleSpeed;
                float _RimWidth;
            CBUFFER_END

            struct Attributes { float4 positionOS : POSITION; };
            struct Varyings { float4 positionCS : SV_POSITION; float2 disc : TEXCOORD0; };

            Varyings Vert(Attributes i)
            {
                Varyings o;
                o.positionCS = TransformObjectToHClip(i.positionOS.xyz);
                o.disc = i.positionOS.xz * 2.0; // -1..1 across the disc
                return o;
            }

            float Hash(float2 p) { return frac(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }

            float Noise(float2 p)
            {
                float2 i = floor(p), f = frac(p);
                f = f * f * (3.0 - 2.0 * f);
                return lerp(lerp(Hash(i), Hash(i + float2(1, 0)), f.x),
                            lerp(Hash(i + float2(0, 1)), Hash(i + float2(1, 1)), f.x), f.y);
            }

            half4 Frag(Varyings i) : SV_Target
            {
                float t = _Time.y;
                float r = length(i.disc);
                if (r > 1.0) discard;

                // Swirl: rotate sample angle more toward the centre.
                float a = atan2(i.disc.y, i.disc.x) + (1.0 - r) * _SwirlTwist + t * _SwirlSpeed;
                float2 sp = float2(cos(a), sin(a)) * r;
                float n = Noise(sp * 4.0 + t * 0.3) * 0.6 + Noise(sp * 9.0 - t * 0.5) * 0.4;
                float streaks = smoothstep(0.55, 0.9, n);

                // Ripples travelling inward.
                float ripple = sin(r * 22.0 + t * _RippleSpeed * 6.0) * 0.5 + 0.5;
                ripple *= smoothstep(0.15, 0.7, r) * 0.35;

                half3 col = lerp(_DeepColor.rgb, _MidColor.rgb, saturate(r * 0.9 + n * 0.35));
                col += _MidColor.rgb * (streaks * 0.8 + ripple);

                float rim = smoothstep(1.0 - _RimWidth, 1.0 - _RimWidth * 0.3, r) * (1.0 - smoothstep(0.97, 1.0, r));
                col += _RimColor.rgb * rim * (0.75 + 0.25 * sin(t * 3.0 + a * 3.0));

                half alpha = saturate(0.92 - smoothstep(0.985, 1.0, r));
                return half4(col, alpha);
            }
            ENDHLSL
        }
    }
}
