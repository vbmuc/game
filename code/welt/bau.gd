class_name Bau
# Kleine Helfer zum Bauen von Formen.

static func kasten(eltern: Node, pos: Vector3, gr: Vector3, mat: Material, fest := false, drehung := 0.0) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var b := BoxMesh.new()
	b.size = gr
	mi.mesh = b
	mi.material_override = mat
	mi.position = pos
	mi.rotation.y = drehung
	eltern.add_child(mi)
	if fest:
		var sb := StaticBody3D.new()
		var cs := CollisionShape3D.new()
		var s := BoxShape3D.new()
		s.size = gr
		cs.shape = s
		sb.add_child(cs)
		mi.add_child(sb)
	return mi

static func zylinder(eltern: Node, pos: Vector3, r: float, h: float, mat: Material, r_oben := -1.0) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var c := CylinderMesh.new()
	c.bottom_radius = r
	c.top_radius = r if r_oben < 0 else r_oben
	c.height = h
	c.radial_segments = 16
	mi.mesh = c
	mi.material_override = mat
	mi.position = pos
	eltern.add_child(mi)
	return mi

static func kugel(eltern: Node, pos: Vector3, r: float, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var s := SphereMesh.new()
	s.radius = r
	s.height = r * 2
	s.radial_segments = 16
	s.rings = 8
	mi.mesh = s
	mi.material_override = mat
	mi.position = pos
	eltern.add_child(mi)
	return mi

static func schild(eltern: Node, pos: Vector3, text: String, gr := 64, c := Color.WHITE, drehung := 0.0) -> Label3D:
	var l := Label3D.new()
	l.text = text
	l.font_size = gr
	l.modulate = c
	l.outline_size = 12
	l.position = pos
	l.rotation.y = drehung
	eltern.add_child(l)
	return l

# Viele Kopien in einem Zug (Instancing), jede mit eigener Größe, Drehung und Farbton.
static func viele(eltern: Node, mesh: Mesh, mat: StandardMaterial3D, formen: Array, farben: Array = []) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = not farben.is_empty()
	mm.mesh = mesh
	mm.instance_count = formen.size()
	for i in formen.size():
		mm.set_instance_transform(i, formen[i])
		if mm.use_colors:
			mm.set_instance_color(i, farben[i])
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	if mm.use_colors and mat:
		mat = mat.duplicate()
		mat.vertex_color_use_as_albedo = true
	if mat:
		mmi.material_override = mat
	eltern.add_child(mmi)
	return mmi
