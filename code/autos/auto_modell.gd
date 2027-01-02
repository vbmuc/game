class_name AutoModell
extends "res://autos/sportwagen.gd"
# Baut ein Auto aus dem Katalog in autos/typen.gd. Vorne = +x.
# Modelle: Nate Koenig, Ian Chen (CC BY 3.0); Cyberbotics (CC BY 4.0 / Apache 2.0); Khronos (CC BY 4.0). Alles ohne Markenzeichen.
const PFAD := "res://assets/auto/"

static func aus_mischung(nr: int) -> Node3D:
	var m: Array = MISCHUNG[posmod(nr, MISCHUNG.size())]
	return bauen(m[0], m[1], m[2])

static func bauen(typ: String, farbe: Color, extra := "") -> Node3D:
	var n := Node3D.new()
	var d: Dictionary = TYPEN[typ]
	n.set_meta("typ", typ)
	var karosse: Node3D = load(PFAD + ("auto" if typ == "sport" else typ) + ".glb").instantiate()
	n.add_child(karosse)
	var raeder := []
	if typ == "sport":
		karosse.rotation.y = PI / 2
		karosse.position.x = -0.25
		_anpassen(karosse, farbe)
	else:
		for mi in karosse.find_children("*", "MeshInstance3D", true, false):
			for i in mi.mesh.get_surface_count():
				mi.set_surface_override_material(i, _material(typ, mi.mesh.surface_get_material(i).resource_name, farbe))
		for p in d["raeder"]:
			for s in [-1.0, 1.0]:
				var halter := Node3D.new()
				halter.position = Vector3(p[0], d["r"], s * (p[1] - d["r"] * 0.22))
				if s < 0:
					halter.rotation.y = PI
				n.add_child(halter)
				var rad: Node3D = load(PFAD + "rad.glb").instantiate()
				rad.scale = Vector3.ONE * d["r"]
				halter.add_child(rad)
				for mi in rad.find_children("*", "MeshInstance3D", true, false):
					mi.material_override = _rad_material()
				raeder.append([rad, s])
	n.set_meta("raeder", raeder)
	_extra(n, d, extra)
	return n

static func _material(typ: String, name: String, farbe: Color) -> Material:
	var k := [typ, name, farbe]
	if lacke.has(k):
		return lacke[k]
	var m: Material
	if name == "Scheibe":
		m = _scheibe()
	elif typ == "limousine":
		var s := StandardMaterial3D.new()
		var teil := "details" if name == "Details" else "bodywork"
		s.albedo_texture = load(PFAD + "limo_%s_base_color.jpg" % teil)
		s.normal_enabled = true
		s.normal_texture = load(PFAD + "limo_%s_normal.jpg" % teil)
		s.normal_scale = 0.25
		s.roughness = 0.6
		if name == "Licht":
			s.albedo_texture = null
			s.normal_enabled = false
			s.albedo_color = Color(0.8, 0.85, 0.9)
			s.metallic = 0.6
			s.roughness = 0.1
		elif name == "Lack":
			s.albedo_color = farbe
			s.ao_enabled = true
			s.ao_texture = load(PFAD + "limo_bodywork_occlusion.jpg")
			s.metallic = 0.45
			s.roughness = 0.28
			s.clearcoat_enabled = true
			s.clearcoat_roughness = 0.06
		m = s
	elif typ == "transporter":
		var s := StandardMaterial3D.new()
		s.albedo_color = {"Lack": farbe, "Licht": Color(0.85, 0.88, 0.9), "Rot": Color(0.5, 0.02, 0.02), "Blinker": Color(0.85, 0.35, 0.05)}.get(name, Color(0.04, 0.04, 0.045))
		s.roughness = {"Lack": 0.3, "Licht": 0.1, "Rot": 0.15, "Blinker": 0.15}.get(name, 0.75)
		if name == "Lack":
			s.clearcoat_enabled = true
			s.clearcoat_roughness = 0.08
			s.metallic = 0.2
		m = s
	else:
		var s := ShaderMaterial.new()
		s.shader = load("res://autos/lack.gdshader")
		s.set_shader_parameter("bild", load(PFAD + typ + "_color.jpg"))
		s.set_shader_parameter("maske", load(PFAD + typ + "_maske.png"))
		s.set_shader_parameter("farbe", farbe)
		m = s
	lacke[k] = m
	return m

static func _rad_material() -> StandardMaterial3D:
	if not lacke.has("rad"):
		var m := StandardMaterial3D.new()
		m.albedo_texture = load(PFAD + "limo_wheels_base_color.jpg")
		m.normal_enabled = true
		m.normal_texture = load(PFAD + "limo_wheels_normal.jpg")
		m.metallic = 0.9
		m.metallic_texture = load(PFAD + "limo_wheels_metallic.jpg")
		m.roughness_texture = load(PFAD + "limo_wheels_roughness.jpg")
		m.ao_enabled = true
		m.ao_texture = load(PFAD + "limo_wheels_occlusion.jpg")
		lacke["rad"] = m
	return lacke["rad"]

# Taxi-Schild, Blaulicht, Aufschriften (alles erfunden)
static func _extra(n: Node3D, d: Dictionary, extra: String) -> void:
	var h: float = d["hoch"]
	var b: float = d["breit"] / 2
	match extra:
		"taxi":
			Bau.kasten(n, Vector3(0.05, h + 0.06, 0), Vector3(0.16, 0.14, 0.46), Mat.leuchten(Color(1, 0.85, 0.2), 0.8))
			for s in [-1.0, 1.0]:
				_schrift(n, "TAXI", Vector3(0.05 + s * 0.085, h + 0.06, 0), s * PI / 2, 30, Color(0.05, 0.05, 0.05))
		"polizei":
			Bau.kasten(n, Vector3(0.05, h + 0.05, 0), Vector3(0.2, 0.1, 1.05), Mat.leuchten(Color(0.05, 0.2, 1.0), 1.2))
			for s in [-1.0, 1.0]:
				Bau.kasten(n, Vector3(0, 0.72, s * (b + 0.01)), Vector3(2.5, 0.2, 0.012), Mat.farbe(Color(0.03, 0.15, 0.55), 0.3))
				_schrift(n, "POLIZEI", Vector3(0, 0.72, s * (b + 0.022)), 0.0 if s > 0 else PI, 46, Color.WHITE)
		"rettung":
			Bau.kasten(n, Vector3(0.75, 2.45, 0), Vector3(0.2, 0.14, 1.5), Mat.leuchten(Color(0.05, 0.2, 1.0), 1.2))
		"paket":
			for s in [-1.0, 1.0]:
				_schrift(n, "FLOTTE KISTE", Vector3(-0.3, 1.2, s * (b - 0.02)), 0.0 if s > 0 else PI, 66, Color(0.8, 0.25, 0.02))
		"handwerk":
			for s in [-1.0, 1.0]:
				_schrift(n, "Sanitär Tropf & Sohn", Vector3(-0.3, 1.2, s * (b - 0.02)), 0.0 if s > 0 else PI, 50, Color.WHITE)
		"bus":
			for s in [-1.0, 1.0]:
				_schrift(n, "STADTBUS", Vector3(-1.5, 1.15, s * (b + 0.02)), 0.0 if s > 0 else PI, 120, Color(0.95, 0.95, 0.95))
			_schrift(n, "12  Stadtpark", Vector3(d["lang"] / 2 - 0.05, 3.15, 0), PI / 2, 60, Color(1.0, 0.7, 0.1))

static func _schrift(n: Node3D, text: String, pos: Vector3, dreh: float, gr: int, c: Color) -> void:
	var l := Bau.schild(n, pos, text, gr, c, dreh)
	l.outline_size = 0
	l.double_sided = false
	l.visibility_range_end = 45.0

static func raeder_drehen(n: Node3D, weg: float) -> void:
	for r in n.get_meta("raeder"):
		r[0].rotate_object_local(Vector3(0, 0, 1), -r[1] * weg / TYPEN[n.get_meta("typ")]["r"])
