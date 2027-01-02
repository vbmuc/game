extends "res://welt/stadt/basis.gd"
# Aussehen der Straßen und Gehwege

func _asphalt() -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://welt/asphalt.gdshader")
	m.set_shader_parameter("farbe", Mat.tex("asphalt_color.jpg"))
	m.set_shader_parameter("normal_t", Mat.tex("asphalt_normal.jpg"))
	m.set_shader_parameter("orm", Mat.tex("asphalt_orm.jpg"))
	m.set_shader_parameter("pfuetzen", Mat.tex("pfuetzen.png"))
	return m

# Flaches Band entlang einer Straße. Stücke auf anderen Straßen werden ausgelassen.
func _band(name: String, von: float, bis: float, y: float, mat: Material, meiden := 0.0, gestrichelt := false) -> void:
	var w: Dictionary = Strassen.wege()[name]
	var a := Strassen.versetzt(name, von)
	var b := Strassen.versetzt(name, bis)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n := a.size()
	var teile := n if w["rund"] else n - 1
	var zahl := 0
	for i in teile:
		if gestrichelt and i % 4 > 1:
			continue
		var j := (i + 1) % n
		if meiden > 0 and Strassen.abstand((a[i] + b[i] + a[j] + b[j]) / 4, name) < meiden:
			continue
		for v in [a[i], b[j], b[i], a[i], a[j], b[j]]:
			st.set_normal(Vector3.UP)
			st.set_uv(Vector2(v.x, v.z) * 0.2)
			st.add_vertex(v + Vector3(0, y, 0))
		zahl += 1
	if zahl == 0:
		return
	st.generate_tangents()
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = mat
	mi.layers = 2
	add_child(mi)

func _strassen() -> void:
	var asphalt := _asphalt()
	var weiss := Mat.farbe(Color(0.85, 0.85, 0.8), 0.7).duplicate()
	weiss.cull_mode = BaseMaterial3D.CULL_DISABLED
	var y := 0.032
	for name in Strassen.wege():
		_band(name, -4.0, 4.0, y, asphalt)
		y -= 0.002
		_band(name, -0.08, 0.08, 0.037, weiss, 4.6, true)
