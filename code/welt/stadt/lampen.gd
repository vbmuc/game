extends "res://welt/stadt/park.gd"
# Straßenlampen und Lichtkegel

func _lampen() -> void:
	var orte := []
	for name in Strassen.wege():
		var seiten := [Strassen.versetzt(name, 5.9), Strassen.versetzt(name, -5.9)]
		var i := 4
		var seite := 0
		while i < seiten[0].size():
			var p: PackedVector3Array = seiten[seite]
			seite = 1 - seite
			if Strassen.abstand(p[i], name) > 6.0 and (p[i].x < FLUSS_A - 1 or p[i].x > FLUSS_B + 1):
				orte.append(p[i])
			i += 11
	orte.append_array([Vector3(70, 0, 37), Vector3(74, 0, 23)])
	var pfosten := []
	var koepfe := []
	var staub := []
	for p in orte:
		for i in 30:
			var h := rng.randf_range(0.6, 4.2)
			var radius := (4.4 - h) * 0.5
			staub.append(Transform3D(Basis(), p + Vector3(rng.randf_range(-radius, radius), h, rng.randf_range(-radius, radius))))
		pfosten.append(Transform3D(Basis(), p + Vector3(0, 2.2, 0)))
		koepfe.append(Transform3D(Basis(), p + Vector3(0, 4.5, 0)))
		var l := SpotLight3D.new()
		l.position = p + Vector3(0, 4.4, 0)
		l.rotation.x = -PI / 2
		l.light_color = Color(1.0, 0.8, 0.5)
		l.spot_range = 14.0
		l.spot_angle = 72.0
		l.light_volumetric_fog_energy = 2.5
		l.distance_fade_enabled = true
		l.distance_fade_begin = 50.0
		l.distance_fade_length = 15.0
		add_child(l)
		lampen_lichter.append(l)
		belegt.append({"p": p, "r": 0.6})
		fest_rund(p + Vector3(0, 2.2, 0), 0.1, 4.4)
	var c := CylinderMesh.new()
	c.bottom_radius = 0.1
	c.top_radius = 0.07
	c.height = 4.4
	Bau.viele(self, c, Mat.farbe(Color(0.15, 0.17, 0.18), 0.4, 0.85), pfosten)
	var k := SphereMesh.new()
	k.radius = 0.22
	k.height = 0.36
	Bau.viele(self, k, lampen_mat, koepfe)
	var punkt := SphereMesh.new()
	punkt.radius = 0.007
	punkt.height = 0.014
	punkt.radial_segments = 4
	punkt.rings = 2
	staub_mat = StandardMaterial3D.new()
	staub_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	staub_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	staub_mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	staub_mat.albedo_color = Color(1.0, 0.8, 0.5, 0.0)
	staub_wolke = Bau.viele(self, punkt, staub_mat, staub)
	staub_wolke.visibility_range_end = 40.0
