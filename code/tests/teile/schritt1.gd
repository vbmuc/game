extends "res://tests/teile/stufen.gd"
# Bilder zu Balkonen, Zäunen und Füllflächen

func frei_bild(name: String, pos: Vector3, blick: Vector3, stunde := 11.0) -> void:
	if spiel.get_node_or_null("testkamera") == null:
		var c := Camera3D.new()
		c.name = "testkamera"
		spiel.add_child(c)
	var cam: Camera3D = spiel.get_node("testkamera")
	cam.position = pos
	cam.look_at(blick)
	cam.current = true
	spiel.korn.visible = false
	spiel.wetter.stunde = stunde
	if pos.y > -10:
		spiel.spieler.global_position = Vector3(blick.x, 0.3, blick.z)
	for k in 12:
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s/%s.png" % [aus, name])
	spiel.spieler.kamera.current = true

func schritt1() -> void:
	var st = spiel.stadt
	print("Häuser: %d, Zäune: %d, Füllungen: %d" % [st.haeuser.size(), st.grundstuecke.size(), st.fuellungen.size()])
	var n := 0
	for i in st.umrisse.size():
		for k in range(i + 1, st.umrisse.size()):
			if not Geometry2D.intersect_polygons(st.umrisse[i], st.umrisse[k]).is_empty():
				n += 1
	pruefe(n == 0, "Nichts steht ineinander (%d Überschneidungen)" % n)
	await frei_bild("a1", Vector3(-40, 60, 30), Vector3(-40, 0, 0))
	await frei_bild("a2", Vector3(0, 60, -25), Vector3(0, 0, -50))
	var mehr: Array = st.haeuser.filter(func(h): return h["typ"] == "mehr")
	for i in 3:
		await frei_bild("b%d" % i, st.vor_haus(mehr[i], 7, 15, 7), st.vor_haus(mehr[i], 0, 4, 6.5))
	var s: Array = st.haeuser.filter(func(h): return h["typ"] == "stadthaus")
	await frei_bild("c0", st.vor_haus(s[1], 5, 15, 3.5), st.vor_haus(s[1], 0, 4, 2))
	var b: Array = st.haeuser.filter(func(h): return h["typ"] == "bungalow" and not st.gaerten.any(func(g): return g["haus"] == h))
	await frei_bild("c1", st.vor_haus(b[0], 2, 16, 5), st.vor_haus(b[0], 0, 4, 1))
	var m: Array = st.haeuser.filter(func(h): return h["typ"] == "modern")
	await frei_bild("c2", st.vor_haus(m[0], 9, 13, 6), st.vor_haus(m[0], 1, 3, 3))
	for i in 4:
		var t: Transform3D = st.fuellungen[i * 3 + 1]
		await frei_bild("d%d" % i, t * Vector3(6, 6, 10), t.origin)
