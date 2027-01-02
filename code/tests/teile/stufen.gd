extends "res://tests/teile/rasen.gd"
# Die sechs Grafikstufen

# Zeigt die sechs Grafikschritte nacheinander am selben Ort.
func stufen() -> void:
	var w = spiel.wetter
	var env: Environment = w.env
	spiel.meldung.text = ""
	var korn: CanvasLayer = spiel.korn
	for stufe in range(1, 7):
		get_viewport().debug_draw = Viewport.DEBUG_DRAW_UNSHADED if stufe < 2 else Viewport.DEBUG_DRAW_DISABLED
		spiel.stufe = stufe
		korn.visible = stufe >= 6
		await bild("stufe%d" % stufe, Vector3(-27, 0.05, 2.5), Vector3(-4, 1.2, 1.0), 20.2, true)
	spiel.stufe = 6
	await bild("a_tag", Vector3(-44, 0.05, -1), Vector3(-58, 2.0, 11), 10.0)
	spiel.spieler.frei = false
	spiel._story()
	spiel.intro.weiter()
	for i in 70:
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(aus + "/a_story.png")
	spiel.intro.ende()
	spiel.meldung.text = ""
	await bild("a_park", Vector3(73, 0.05, 2), Vector3(68, 1.0, 26), 15.5)
	await bild("a_bruecke", Vector3(30, 0.05, 3.5), Vector3(50, 1.5, -2), 17.3)
