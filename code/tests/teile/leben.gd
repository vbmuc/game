extends "res://tests/teile/autos.gd"
# Parken, Reden, Trampolin, Schwimmen, Klettern, feste Dinge

func warte(s: float) -> void:
	for i in int(s * 60):
		await get_tree().physics_frame

func leben() -> void:
	var st = spiel.stadt
	var sp = spiel.spieler
	var v = spiel.verkehr
	print("Häuser: %d, Gärten: %d, Parkplätze: %d, Autos: %d, Leute: %d, Dinge: %d" % [st.haeuser.size(), st.haeuser.filter(func(h): return h["hinten"] > 5).size(), st.parkplaetze.size(), v.autos.size(), spiel.leute.leute.size(), st.dinge.size()])
	spiel._frei()
	# Reden
	var l: Dictionary = spiel.leute.leute[0]
	spiel.leute.ruhe = 0.0
	sp.global_position = l["n"].global_position - l["n"].basis.z * 1.0
	await warte(0.5)
	pruefe(spiel.dialog.offen(), "Rempler spricht dich an: " + spiel.dialog.text_l.text)
	await warte(1.0)
	sp.rotation.y = atan2(-(l["n"].position.x - sp.position.x), -(l["n"].position.z - sp.position.z))
	sp.kamera.rotation.x = 0
	for i in 8:
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(aus + "/l_reden.png")
	spiel.dialog.antworten(0)
	pruefe(spiel.dialog.phase == "schluss", "Antwort: " + spiel.dialog.text_l.text)
	await warte(7.0)
	pruefe(not spiel.dialog.offen() and l["zustand"] == "geht", "Person geht weiter")
	# Trampolin
	if st.federn.size() > 0:
		var f: Array = st.federn[0]
		sp.global_position = f[0] + Vector3(0, 1.0, 0)
		sp.velocity = Vector3.ZERO
		var hoch := 0.0
		for i in 150:
			await get_tree().physics_frame
			hoch = maxf(hoch, sp.global_position.y - f[0].y)
		pruefe(hoch > 1.05, "Trampolin federt (%.2f m)" % hoch)
	# Schwimmen und rausklettern
	sp.global_position = Vector3(42.0, 1.5, -20)
	sp.velocity = Vector3.ZERO
	await warte(2.5)
	pruefe(sp.schwimmt, "Schwimmt im Fluss (y=%.2f)" % sp.global_position.y)
	sp.rotation.y = PI / 2
	Input.action_press("vor")
	await warte(2.0)
	Input.action_press("springen")
	await warte(2.5)
	Input.action_release("springen")
	Input.action_release("vor")
	pruefe(sp.global_position.y > -0.3, "Aus dem Fluss geklettert %s" % sp.global_position)
	# Zaun: durchlaufen geht nicht, drüber springen schon
	var g: Dictionary = st.grundstuecke.filter(func(q): return q["hinten"] > 5 and q["art"] != 2)[1]
	var t: Transform3D = g["t"]
	var hz: float = -g["m"].y / 2 - g["hinten"]
	sp.global_position = t * Vector3(0, 0.1, hz + 1.6)
	sp.rotation.y = t.basis.get_euler().y
	Input.action_press("vor")
	await warte(1.2)
	pruefe((t.affine_inverse() * sp.global_position).z > hz, "Zaun hält auf")
	Input.action_press("springen")
	await warte(1.6)
	Input.action_release("springen")
	Input.action_release("vor")
	pruefe((t.affine_inverse() * sp.global_position).z < hz, "Über den Zaun geklettert")
	# Verkehr im Zeitraffer: wird ein- und ausgeparkt, bleibt niemand stecken?
	var ein := 0
	var aus_z := 0
	var zust: Array = v.autos.map(func(a): return a["zustand"])
	for i in 60 * 120:
		v.aktualisieren(1.0 / 30.0, Vector3(999, 0, 999), 0.0)
		for k in v.autos.size():
			var z: String = v.autos[k]["zustand"]
			if z != zust[k]:
				if z == "weg" and zust[k] == "platz": aus_z += 1
				if z == "platz": ein += 1
				if z == "rand": ein += 1
				if zust[k] == "rand": aus_z += 1
				zust[k] = z
	pruefe(ein > 3 and aus_z > 3, "Parken: %d mal eingeparkt, %d mal ausgeparkt" % [ein, aus_z])
	var eng := 0
	for a in v.autos:
		for b in v.autos:
			if a != b and a["zustand"] == "fahrt" and b["zustand"] == "fahrt" and a["spur"] == b["spur"] and a["spur"].abstand(a["s"], b["s"]) < 9:
				eng += 1
	pruefe(eng < 4, "Keine Autokette (%d enge Paare)" % eng)

func leben_bilder() -> void:
	var st = spiel.stadt
	await frei_bild("l1", Vector3(-40, 70, 40), Vector3(-40, 0, 5))
	var pp: Transform3D = st.parkplaetze[0]["t"]
	await frei_bild("l2", pp * Vector3(9, 8, 17), pp * Vector3(0, 0, 2))
	var mit: Array = st.haeuser.filter(func(h): return h["hinten"] > 5)
	for i in 4:
		await frei_bild("l%d" % (3 + i), st.vor_haus(mit[i], 7.5, -14, 5.5), st.vor_haus(mit[i], 0, -8, 0.5))
	var sp: Array = st.dinge.filter(func(d): return d["text"] == "Schaukeln")
	if sp.size() > 0:
		await frei_bild("l7", sp[0]["pos"] + Vector3(6, 3.0, 5), sp[0]["pos"] + Vector3(1, 0.4, 1))
	var a: Array = spiel.verkehr.autos.filter(func(q): return q["zustand"] == "rand")
	await frei_bild("l8", a[2]["n"].position + Vector3(7, 4, 7), a[2]["n"].position)
