extends Node3D
# Aussehen und Bewegungen der Menschen
# Menschen (Microsoft Rocketbox, MIT-Lizenz): Aussehen und Spaziergänge.
# NUR figur() ändern, wenn die Leute anders aussehen sollen.
const NAMEN := ["female01", "male01", "female04", "male04", "female07", "male07", "female10", "male10", "female02", "male02", "female05", "male06", "female12", "male09", "male15", "female_business", "male_business"]
static var materialien := {}
static var bewegungen := {}
var leute := []
# Nachbarn: Spaziergänger, Gassigeher, Jogger, Gesprächsgruppen, Leute am Handy und auf Bänken.
var rng := RandomNumberGenerator.new()
var zaehler := 0

static func _material(typ: String, teil: String) -> StandardMaterial3D:
	var k := typ + teil
	if not materialien.has(k):
		var pfad := "res://assets/leute/%s/" % typ
		var m := StandardMaterial3D.new()
		if teil == "opacity" and ResourceLoader.exists(pfad + "opacity_color.png"):
			m.albedo_texture = load(pfad + "opacity_color.png")
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
			m.alpha_scissor_threshold = 0.45
			m.cull_mode = BaseMaterial3D.CULL_DISABLED
			m.roughness = 0.7
		else:
			m.albedo_texture = load(pfad + teil + "_color.jpg")
			m.normal_enabled = true
			m.normal_texture = load(pfad + teil + "_normal.jpg")
			m.roughness = 0.65 if teil == "head" else 0.85
		materialien[k] = m
	return materialien[k]

# Fertig aufbereitete Bewegung laden (assets/anim, f_ = Frau, m_ = Mann).
static func _bewegung(datei: String) -> Animation:
	if not bewegungen.has(datei):
		bewegungen[datei] = load("res://assets/anim/%s.res" % datei)
	return bewegungen[datei]

# Weich in eine andere Bewegung wechseln.
static func spielen(f: Node3D, bewegung: String, blende := 0.3, tempo := 1.0) -> void:
	var ap: AnimationPlayer = f.get_meta("ap")
	if not ap.has_animation(bewegung):
		var g := "f" if String(f.get_meta("typ")).begins_with("female") else "m"
		ap.get_animation_library("").add_animation(bewegung, _bewegung("%s_%s" % [g, bewegung]))
	ap.speed_scale = tempo
	ap.play(bewegung, blende)

# Figur schaut nach -z.
static func figur(typ: String, bewegung := "idle") -> Node3D:
	var n := Node3D.new()
	var m: Node3D = load("res://assets/leute/%s/figur.fbx" % typ).instantiate()
	m.rotation.y = PI
	n.add_child(m)
	for mi in m.find_children("*", "MeshInstance3D", true, false):
		for i in mi.mesh.get_surface_count():
			var name: String = mi.mesh.surface_get_material(i).resource_name
			mi.set_surface_override_material(i, _material(typ, name.get_slice("_", 1)))
		mi.visibility_range_end = 75.0
	for alt in m.find_children("*", "AnimationPlayer", true, false):
		alt.free()
	var ap := AnimationPlayer.new()
	m.add_child(ap)
	var lib := AnimationLibrary.new()
	ap.add_animation_library("", lib)
	ap.deterministic = true
	n.set_meta("ap", ap)
	n.set_meta("typ", typ)
	spielen(n, bewegung, 0.0)
	ap.seek(randf() * ap.current_animation_length, true)
	return n
