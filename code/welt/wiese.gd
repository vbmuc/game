extends MultiMeshInstance3D
# Die Wiese: Grasbüschel in einem Raster, das mit dem Spieler mitwandert (Instancing).
const ABSTAND := 0.27
const REIHE := 148
var material: ShaderMaterial

func einrichten(maske: Image) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 8
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in 8:
		var fuss := Vector3(rng.randf_range(-0.13, 0.13), 0, rng.randf_range(-0.13, 0.13))
		var quer := Vector3(0.011, 0, 0).rotated(Vector3.UP, rng.randf() * TAU)
		var neig := Vector3(rng.randf_range(-0.05, 0.05), 0, rng.randf_range(-0.05, 0.05))
		var h := rng.randf_range(0.09, 0.15)
		var m := fuss + neig * 0.35 + Vector3(0, h * 0.6, 0)
		var spitze := fuss + neig + Vector3(0, h, 0)
		for p in [fuss - quer, fuss + quer, m + quer * 0.7, fuss - quer, m + quer * 0.7, m - quer * 0.7, m - quer * 0.7, m + quer * 0.7, spitze]:
			st.add_vertex(p)
	material = ShaderMaterial.new()
	material.shader = load("res://welt/wiese.gdshader")
	material.set_shader_parameter("maske", ImageTexture.create_from_image(maske))
	for n in ["g0", "g1", "g2"]:
		material.set_shader_parameter(n, Vector4(9999, 9999, 1, 0))
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = st.commit()
	mm.instance_count = REIHE * REIHE
	for i in REIHE:
		for k in REIHE:
			mm.set_instance_transform(i * REIHE + k, Transform3D(Basis(), Vector3((i - REIHE / 2) * ABSTAND, 0, (k - REIHE / 2) * ABSTAND)))
	multimesh = mm
	material_override = material
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	layers = 2
	custom_aabb = AABB(Vector3(-22, -0.1, -22), Vector3(44, 1.2, 44))

func folgen(p: Vector3) -> void:
	position = Vector3(roundf(p.x / ABSTAND) * ABSTAND, 0, roundf(p.z / ABSTAND) * ABSTAND)
