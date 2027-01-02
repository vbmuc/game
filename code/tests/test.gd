extends "res://tests/teile/leben.gd"
# Automatische Tests.

func _ready() -> void:
	spiel = get_parent()
	DirAccess.make_dir_recursive_absolute(aus)
	await ablauf()
	get_tree().quit()

func ablauf() -> void:
	if "--rasen" in OS.get_cmdline_user_args():
		await rasen_test()
		return
	if "--nichts" in OS.get_cmdline_user_args():
		return
	if "--leben" in OS.get_cmdline_user_args():
		await leben()
		return
	if "--lebenbilder" in OS.get_cmdline_user_args():
		await leben_bilder()
		return
	if "--autos" in OS.get_cmdline_user_args():
		await autos_bilder()
		return
	if "--schritt1" in OS.get_cmdline_user_args():
		await schritt1()
		return
	if "--rand" in OS.get_cmdline_user_args():
		await rand_test()
		return
	if "--stadt" in OS.get_cmdline_user_args():
		await rundgang()
		return
	if "--stufen" in OS.get_cmdline_user_args():
		await stufen()
		return
	if "--maus" in OS.get_cmdline_user_args():
		spiel._frei()
		var vorher: float = spiel.spieler.rotation.y
		var hoch: float = spiel.spieler.kamera.rotation.x
		var e := InputEventMouseMotion.new()
		e.position = get_viewport().get_visible_rect().size / 2
		e.global_position = e.position
		e.relative = Vector2(200, 80)
		for i in 3:
			await get_tree().process_frame
		Input.parse_input_event(e)
		for i in 3:
			await get_tree().process_frame
		pruefe(absf(spiel.spieler.rotation.y - vorher) > 0.1, "Umschauen links/rechts")
		pruefe(absf(spiel.spieler.kamera.rotation.x - hoch) > 0.05, "Umschauen hoch/runter")
		return
	if "--kurz" in OS.get_cmdline_user_args():
		spiel.spieler.frei = false
		spiel._story()
		spiel.intro.weiter()
		for i in 75:
			await get_tree().process_frame
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(aus + "/7_story.png")
		spiel.intro.ende()
		pruefe(spiel.spieler.frei, "Story endet")
		await bild("4_nacht_regen", Vector3(-26, 0.05, 3), Vector3(-2, 2.0, 5), 22.0, true)
		await bild("3_park", Vector3(62, 0.05, 6), Vector3(68, 1.0, 26), 20.0)
		return
	var sp = spiel.spieler
	var st = spiel.stadt
	var start: Vector3 = sp.global_position
	Input.action_press("vor")
	for k in 60:
		await get_tree().physics_frame
	Input.action_release("vor")
	pruefe(sp.global_position.distance_to(start) > 3 and absf(sp.global_position.y) < 0.6, "Laufen %s" % sp.global_position)
	sp.global_position = Vector3(36, 0.1, 0)
	sp.rotation.y = -PI / 2
	Input.action_press("vor")
	Input.action_press("rennen")
	for k in 220:
		await get_tree().physics_frame
	Input.action_release("vor")
	Input.action_release("rennen")
	pruefe(sp.global_position.x > 56 and sp.global_position.y > -0.3, "Brücke %s" % sp.global_position)
	print("Häuser: %d, Bewohner: %d" % [st.haeuser.size(), spiel.leute.zaehler])
	for id in ["zeitungen", "flaschen", "flyer"]:
		var vorher := Speichern.geld
		spiel.job_starten(id)
		var j = spiel.job
		for z in j.ziele.duplicate():
			if id == "zeitungen":
				# echter Wurf aus 4 m Entfernung
				var von: Vector3 = z["pos"] + Vector3(0, 0.5, 4)
				j.klick(von, (z["pos"] - von).normalized())
				for i in 90:
					j.aktualisieren(1.0 / 60.0)
			else:
				j.benutzen(z["pos"])
		pruefe(spiel.job == null and Speichern.geld > vorher, "Job %s: +%.2f €" % [id, Speichern.geld - vorher])

func rand_test() -> void:
	var st = spiel.stadt
	var cam := Camera3D.new()
	spiel.add_child(cam)
	spiel.korn.visible = false
	var h: Dictionary = st.gaerten[0]["haus"]
	var orte := [
		["k1_oben", Vector3(-40, 55, 12), Vector3(-40, 0, -3)],
		["k2_oben", Vector3(-70, 60, 72), Vector3(-70, 0, 55)],
		["k3_kreuzung", Vector3(-70, 14, 20), Vector3(-73, 0, 8)],
		["k4_garten", st.vor_haus(h, 10, 27, 16), st.vor_haus(h, 0, 8, 0)],
		["k5_bord", Vector3(-22, 1.5, 5), Vector3(-12, 0, 9)],
	]
	spiel.wetter.stunde = 11.0
	for o in orte:
		cam.position = o[1]
		cam.look_at(o[2])
		cam.current = true
		spiel.spieler.global_position = Vector3(o[2].x, 0.2, o[2].z)
		for k in 14:
			await get_tree().process_frame
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png("%s/%s.png" % [aus, o[0]])
	print("Häuser: %d, Grundstücke: %d, Gärten: %d, Füllungen: %d" % [st.haeuser.size(), st.grundstuecke.size(), st.gaerten.size(), st.fuellungen.size()])
