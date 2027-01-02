shader_type spatial;
render_mode cull_back;
// Asphalt mit Nässe, Pfützen und echter Planar-Reflexion (Spiegelkamera).
uniform sampler2D farbe : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D normal_t : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D orm : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D pfuetzen : filter_linear_mipmap, repeat_enable;
global uniform float naesse;
global uniform sampler2D spiegel_bild : filter_linear, repeat_disable;
varying vec3 welt;

void vertex() {
	welt = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 uv = welt.xz * 0.17;
	float p = texture(pfuetzen, welt.xz * 0.045).r * smoothstep(0.3, 0.9, naesse);
	vec3 o = texture(orm, uv).rgb;
	vec3 a = texture(farbe, uv).rgb * (0.85 + 0.3 * texture(farbe, uv * 0.13).r * 2.0);
	ALBEDO = a * mix(1.0, 0.45, naesse) * mix(1.0, 0.5, p);
	ROUGHNESS = mix(mix(o.g, 0.2, naesse), 0.02, p);
	AO = o.r;
	NORMAL_MAP = mix(texture(normal_t, uv).rgb, vec3(0.5, 0.5, 1.0), p);
	SPECULAR = 0.5;
	if (naesse > 0.02) {
		vec2 stoer = (texture(normal_t, uv).rg - 0.5) * 0.035 * (1.0 - p);
		vec2 s = vec2(SCREEN_UV.x, 1.0 - SCREEN_UV.y) + stoer;
		float r = ROUGHNESS * 0.022;
		vec3 sp = vec3(0.0);
		for (int i = 0; i < 12; i++) {
			float w = float(i) * 2.39996;
			float d = sqrt((float(i) + 0.5) / 12.0) * r;
			sp += textureLod(spiegel_bild, s + vec2(cos(w), sin(w) * 2.5) * d, 0.0).rgb;
		}
		sp /= 12.0;
		float fresnel = 0.05 + 0.95 * pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 4.0);
		float kraft = naesse * mix(clamp(fresnel * 1.6, 0.0, 0.55), clamp(fresnel + 0.35, 0.0, 0.95), p);
		EMISSION = sp * kraft;
		ALBEDO *= 1.0 - kraft * 0.6;
		SPECULAR = mix(0.5, 0.15, naesse);
	}
}
