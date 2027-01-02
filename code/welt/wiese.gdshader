shader_type spatial;
render_mode cull_disabled, specular_disabled;
// Dichtes Gras rund um den Spieler. In Nachbarsgärten steht es hoch, bis es gemäht ist.
uniform sampler2D maske : filter_linear, repeat_disable;
uniform vec4 g0; uniform vec4 g1; uniform vec4 g2;   // Haus x, z, cos, sin
uniform float mitte_z;
uniform vec2 rasen_gr = vec2(12.4, 7.7);
uniform sampler2D m0 : filter_linear, repeat_disable, hint_default_black;
uniform sampler2D m1 : filter_linear, repeat_disable, hint_default_black;
uniform sampler2D m2 : filter_linear, repeat_disable, hint_default_black;
global uniform float naesse;
varying vec3 farbe;

float zufall(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

vec2 im_garten(vec4 g, vec2 p) {
	vec2 d = p - g.xy;
	vec2 l = vec2(d.x * g.z - d.y * g.w, d.x * g.w + d.y * g.z);
	return (l - vec2(0.0, mitte_z)) / rasen_gr + 0.5;
}
bool drin(vec2 u) { return u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0; }

void vertex() {
	vec2 p = MODEL_MATRIX[3].xz;
	vec2 zelle = floor(p / 0.27 + 0.5);
	float r1 = zufall(zelle);
	float r2 = zufall(zelle + 17.3);
	vec2 vers = vec2(r1, r2) * 0.24 - 0.12;
	vec2 w = p + vers;
	float da = step(0.5, texture(maske, (w + vec2(125.0, 115.0)) / vec2(250.0, 230.0)).r);
	float hoehe = 0.7 + 0.6 * zufall(zelle + 5.1);
	float kurz = 0.0;
	float lang = 0.0;
	vec2 u = im_garten(g0, w);
	if (drin(u)) { lang = 1.0; kurz = texture(m0, u).r; }
	u = im_garten(g1, w);
	if (drin(u)) { lang = 1.0; kurz = texture(m1, u).r; }
	u = im_garten(g2, w);
	if (drin(u)) { lang = 1.0; kurz = texture(m2, u).r; }
	hoehe *= mix(1.0, mix(2.6, 0.32, step(0.5, kurz)), lang);
	float fern = 1.0 - smoothstep(14.0, 19.5, distance(w, CAMERA_POSITION_WORLD.xz));
	float a = r1 * 6.283;
	vec3 v = VERTEX;
	float anteil = v.y / 0.14;
	v.xz = mat2(vec2(cos(a), sin(a)), vec2(-sin(a), cos(a))) * v.xz;
	v.y *= hoehe;
	v.x += sin(TIME * 1.7 + w.x * 0.8 + w.y * 0.6) * 0.035 * anteil * min(hoehe, 2.0);
	v.z += cos(TIME * 1.3 + w.x * 0.5) * 0.02 * anteil;
	v *= da * step(0.02, fern);
	v.y *= fern;
	v.xz += vers;
	VERTEX = v;
	vec3 dunkel = vec3(0.035, 0.085, 0.012);
	vec3 hell = mix(vec3(0.13, 0.27, 0.04), vec3(0.24, 0.33, 0.06), r2);
	if (lang > 0.5 && kurz > 0.5) { hell = vec3(0.34, 0.5, 0.1); dunkel = vec3(0.1, 0.19, 0.03); }
	farbe = mix(dunkel, hell, clamp(anteil, 0.0, 1.0));
}

void fragment() {
	ALBEDO = farbe * (1.0 - naesse * 0.35);
	NORMAL = normalize((VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
	ROUGHNESS = mix(0.95, 0.55, naesse);
}
