shader_type spatial;
// Autolack: Rot der Maske = Lack, Gruen = Glas, Blau = Lampen
uniform sampler2D bild : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D maske : filter_linear_mipmap;
uniform vec3 farbe : source_color = vec3(0.5);
uniform float metallic_lack = 0.45;
global uniform float nachtlicht;
void fragment() {
	vec3 t = texture(bild, UV).rgb;
	vec3 m = texture(maske, UV).rgb;
	vec3 lack = farbe * mix(0.3, 1.05, smoothstep(0.05, 0.65, t.g));
	ALBEDO = mix(t, lack, m.r);
	METALLIC = m.r * metallic_lack + m.g * 0.5;
	ROUGHNESS = mix(mix(0.65, 0.28, m.r), 0.04, m.g);
	SPECULAR = 0.5 + 0.3 * m.g;
	CLEARCOAT = m.r;
	CLEARCOAT_ROUGHNESS = 0.06;
	EMISSION = t * m.b * nachtlicht * 2.5;
}
