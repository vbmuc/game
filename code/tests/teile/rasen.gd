extends "res://tests/teile/rundgang.gd"
# Test Rasenmähen

func rasen_test() -> void:
	var r = spiel.rasen
	var st = spiel.stadt
	print("Gärten: %d, Häuser: %d" % [r.gaerten.size(), st.haeuser.size()])
	var g: Dictionary = r.gaerten[0]
	var h: Dictionary = g["haus"]
	var R: Rect2 = st.RASEN
	spiel.meldung.text = ""
	await bild("r1_nachbar", st.vor_haus(h, -0.8, 16.6, 0.1), st.vor_haus(h, -1.8, 12.0, 0.8), 11.0)
	pruefe(r.hinweis(spiel.spieler.global_position) != "", "Nachbar ansprechbar")
	var vorher := Speichern.geld
	pruefe(r.benutzen(spiel.spieler.global_position), "Auftrag angenommen")
	spiel.spieler.frei = true
	# echtes Schieben mit Tastendruck
	await bild("r2_start", st.vor_haus(h, -5.6, 13.0, 0.05), st.vor_haus(h, -5.6, 8.0, 0.0), 11.0)
	Input.action_press("vor")
	for k in 90:
		await get_tree().physics_frame
	Input.action_release("vor")
	pruefe(r.prozent(0) > 3, "Schieben mäht (%d %%)" % r.prozent(0))
	# Bahnen abfahren
	var z := R.position.y + 0.4
	var bahn := 0
	while g["zustand"] == "angenommen" and z < R.end.y + 0.4:
		var x := R.position.x
		while x <= R.end.x:
			r.maehen(0, st.vor_haus(h, x, z))
			x += 0.25
		z += 0.9
		bahn += 1
		if bahn == 4:
			await bild("r3b_kante", st.vor_haus(h, 0.0, R.position.y + 6.2, 0.9), st.vor_haus(h, 0.0, R.position.y + 3.0, -0.4), 11.0)
			var y := R.position.y + 4.3
			await bild("r3_halb", st.vor_haus(h, -3.0, y + 1.7, 0.05), st.vor_haus(h, -0.5, y - 0.6, 0.0), 11.0)
			print("Halbzeit: %d %%" % r.prozent(0))
	pruefe(g["zustand"] == "fertig" and r.prozent(0) == 100, "Fertig bei 100 %% nach %d Bahnen" % bahn)
	pruefe(is_equal_approx(Speichern.geld, vorher + 20.0), "20 € bezahlt")
	await bild("r4_fertig", st.vor_haus(h, 4, 16.5, 0.1), st.vor_haus(h, -1, 8, 0.0), 11.0)
	await bild("r5_wiese", st.vor_haus(h, 9, 3, 0.1), st.vor_haus(h, 2, -6, 1.0), 11.0)
	await bild("r6_hinten", st.vor_haus(h, -9, -10, 0.1), st.vor_haus(h, 0, 0, 2.0), 11.0)
	spiel.ipad_auf("jobs")
	await bild("r7_ipad", st.vor_haus(h, 4, 16.5, 0.1), st.vor_haus(h, -1, 8, 0.0), 11.0)
