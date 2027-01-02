extends RefCounted
# Farben, Materialien, Fenster und Grundbausteine
# Alle Haustypen. NUR hier ändern, wenn Häuser, Türen oder Zäune anders aussehen sollen.
# Lokal: +z zeigt zur Straße.
var welt: Node3D
var stadt: Node
var rng: RandomNumberGenerator
var listen := {}
var ohne_garage := false
const PUTZ := [Color(0.96, 0.95, 0.92), Color(0.9, 0.82, 0.62), Color(0.62, 0.72, 0.8), Color(0.82, 0.52, 0.4), Color(0.7, 0.76, 0.62), Color(0.42, 0.45, 0.5), Color(0.86, 0.72, 0.5)]
const DACH := [Color(0.72, 0.28, 0.18), Color(0.28, 0.3, 0.34), Color(0.45, 0.2, 0.14)]

func _mat(name: String) -> Material:
	match name:
		"fenster_hell": return stadt.fenster_mat
		"fenster_dunkel": return Mat.farbe(Color(0.07, 0.11, 0.15), 0.04, 0.9)
		"weiss": return Mat.farbe(Color(0.93, 0.93, 0.9), 0.45)
		"anthrazit": return Mat.farbe(Color(0.09, 0.1, 0.11), 0.35, 0.6)
		"beton": return Mat.flaeche("gehweg", Color(0.85, 0.85, 0.85))
		"holz": return Mat.flaeche("holz", Color(1.0, 0.8, 0.62))
		"stahl": return Mat.farbe(Color(0.7, 0.72, 0.74), 0.2, 1.0)
		"glas":
			var m := Mat.farbe(Color(0.45, 0.65, 0.72, 0.4), 0.02, 0.6)
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			return m
		"markise_rot": return Mat.farbe(Color(0.6, 0.09, 0.09), 0.8)
		"markise_gruen": return Mat.farbe(Color(0.08, 0.3, 0.2), 0.8)
		"balkon_rot": return Mat.farbe(Color(0.62, 0.16, 0.1), 0.5)
		"balkon_blau": return Mat.farbe(Color(0.1, 0.3, 0.5), 0.5)
		"balkon_gelb": return Mat.farbe(Color(0.85, 0.6, 0.12), 0.5)
		"terrakotta": return Mat.farbe(Color(0.55, 0.25, 0.14), 0.9)
		"blume_rot": return Mat.farbe(Color(0.85, 0.06, 0.1), 0.8)
		"blume_gelb": return Mat.farbe(Color(0.95, 0.7, 0.05), 0.8)
		"blume_lila": return Mat.farbe(Color(0.45, 0.15, 0.65), 0.8)
		"blatt_gruen": return Mat.farbe(Color(0.12, 0.32, 0.06), 0.9)
		"tonne_grau": return Mat.farbe(Color(0.16, 0.17, 0.18), 0.6)
		"tonne_blau": return Mat.farbe(Color(0.04, 0.16, 0.45), 0.5)
		"tonne_gelb": return Mat.farbe(Color(0.85, 0.65, 0.02), 0.5)
		"tonne_braun": return Mat.farbe(Color(0.22, 0.12, 0.05), 0.6)
	return Mat.farbe(Color.MAGENTA)

# Sich wiederholende Kleinteile sammeln, am Ende in einem Zug zeichnen (Instancing).
func teil(mat: String, t: Transform3D, pos: Vector3, gr: Vector3) -> void:
	if not listen.has(mat):
		listen[mat] = []
	listen[mat].append(t * Transform3D(Basis().scaled(gr), pos))

func abschliessen() -> void:
	var b := BoxMesh.new()
	b.size = Vector3.ONE
	for name in listen:
		var mm := Bau.viele(welt, b, null, listen[name])
		mm.material_override = _mat(name)

func block(n: Node3D, pos: Vector3, gr: Vector3, mat: Material) -> void:
	Bau.kasten(n, pos, gr, mat)

func _kollision(n: Node3D, pos: Vector3, gr: Vector3, neigung := 0.0) -> void:
	var sb := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var s := BoxShape3D.new()
	s.size = gr
	cs.shape = s
	sb.add_child(cs)
	sb.position = pos
	sb.rotation.x = neigung
	n.add_child(sb)

func fenster(t: Transform3D, pos: Vector3, b: float, h: float, rahmen := "weiss", sprosse := true) -> void:
	teil(rahmen, t, pos, Vector3(b + 0.16, h + 0.16, 0.06))
	teil("fenster_hell" if rng.randf() < 0.45 else "fenster_dunkel", t, pos + Vector3(0, 0, 0.03), Vector3(b, h, 0.03))
	if sprosse:
		teil(rahmen, t, pos + Vector3(0, 0, 0.055), Vector3(0.05, h, 0.02))
	teil("beton", t, pos + Vector3(0, -h / 2 - 0.12, 0.1), Vector3(b + 0.3, 0.07, 0.22))

func masse(typ: String) -> Vector2:
	match typ:
		"hochhaus": return Vector2(13, 13)
		"mehr": return Vector2(13, 10)
		"laden": return Vector2(11, 9)
		"bungalow": return Vector2(11, 8)
		"modern": return Vector2(9.5, 9)
	return Vector2(8.5, 8.5)
