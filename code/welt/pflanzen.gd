class_name Pflanzen
# Bäume (Rinde + Blätterbüschel) und Gras, alles per Instancing.
static var kronen := []
static var stamm: Mesh

static func _karte(st: SurfaceTool, mitte: Vector3, b: Basis, g: float) -> void:
	var ecken := [Vector3(-g, -g, 0), Vector3(g, -g, 0), Vector3(g, g, 0), Vector3(-g, g, 0)]
	var uvs := [Vector2(0, 1), Vector2(1, 1), Vector2(1, 0), Vector2(0, 0)]
	for i in [0, 2, 1, 0, 3, 2]:
		st.set_normal((mitte.normalized() * 0.8 + Vector3.UP * 0.5).normalized())
		st.set_uv(uvs[i])
		st.add_vertex(mitte + b * ecken[i])

static func krone(blatt: String, saat: int) -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = saat
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in 150:
		var v := Vector3(rng.randfn(), rng.randfn(), rng.randfn()).normalized() * pow(rng.randf(), 0.33)
		v *= Vector3(1.9, 1.6, 1.9)
		var b := Basis.from_euler(Vector3(rng.randf_range(-0.9, 0.9), rng.randf() * TAU, rng.randf() * TAU))
		_karte(st, v, b, rng.randf_range(0.35, 0.6))
	var mesh := st.commit()
	var m := StandardMaterial3D.new()
	m.albedo_texture = Mat.tex(blatt)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	m.alpha_scissor_threshold = 0.4
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.roughness = 0.75
	m.backlight_enabled = true
	m.backlight = Color(0.25, 0.3, 0.1)
	m.vertex_color_use_as_albedo = true
	mesh.surface_set_material(0, m)
	return mesh

static func grasbueschel() -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = 3
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in 9:
		var fuss := Vector3(rng.randf_range(-0.14, 0.14), 0, rng.randf_range(-0.14, 0.14))
		var quer := Vector3(0.012, 0, 0).rotated(Vector3.UP, rng.randf() * TAU)
		var spitze := fuss + Vector3(rng.randf_range(-0.07, 0.07), rng.randf_range(0.09, 0.2), rng.randf_range(-0.07, 0.07))
		for p in [fuss - quer, spitze, fuss + quer]:
			st.set_normal(Vector3.UP)
			st.set_color(Color(0.55, 0.55, 0.55) if p.y == 0 else Color.WHITE)
			st.add_vertex(p)
	var mesh := st.commit()
	var m := StandardMaterial3D.new()
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.vertex_color_use_as_albedo = true
	m.roughness = 0.9
	mesh.surface_set_material(0, m)
	return mesh
