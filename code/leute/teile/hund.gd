extends "res://leute/teile/figur.gd"
# Aussehen des Hundes

func _hund(farbe: Color) -> Node3D:
	var n := Node3D.new()
	var fell := Mat.farbe(farbe, 0.95)
	var kapsel := func(pos: Vector3, r: float, h: float, drehung: Vector3, eltern: Node3D) -> MeshInstance3D:
		var m := MeshInstance3D.new()
		var c := CapsuleMesh.new()
		c.radius = r
		c.height = h
		m.mesh = c
		m.position = pos
		m.rotation = drehung
		m.material_override = fell
		eltern.add_child(m)
		return m
	kapsel.call(Vector3(0, 0.4, 0), 0.14, 0.62, Vector3(PI / 2, 0, 0), n)
	kapsel.call(Vector3(0, 0.55, -0.3), 0.07, 0.28, Vector3(-0.7, 0, 0), n)
	Bau.kugel(n, Vector3(0, 0.66, -0.39), 0.11, fell)
	kapsel.call(Vector3(0, 0.63, -0.51), 0.05, 0.18, Vector3(PI / 2, 0, 0), n)
	Bau.kugel(n, Vector3(0, 0.63, -0.6), 0.03, Mat.farbe(Color(0.02, 0.02, 0.02), 0.3))
	for x in [-0.09, 0.09]:
		kapsel.call(Vector3(x, 0.7, -0.36), 0.035, 0.16, Vector3(0, 0, x * 4.0), n)
	kapsel.call(Vector3(0, 0.55, 0.38), 0.035, 0.3, Vector3(0.8, 0, 0), n)
	var beine := []
	for x in [-0.09, 0.09]:
		for z in [-0.2, 0.2]:
			var g := Node3D.new()
			g.position = Vector3(x, 0.36, z)
			n.add_child(g)
			kapsel.call(Vector3(0, -0.18, 0), 0.045, 0.38, Vector3.ZERO, g)
			beine.append(g)
	n.set_meta("beine", beine)
	add_child(n)
	return n
