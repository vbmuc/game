extends Node
# Screenshot und Prüfung
# Automatischer Test: spielt alle Jobs durch und macht Screenshots.
var spiel: Node
var aus := "/home/claude/bilder"

func bild(name: String, pos: Vector3, blick: Vector3, stunde := 10.0, regen := false) -> void:
	spiel.wetter.stunde = stunde
	spiel.wetter.regen = regen
	spiel.wetter.regen_timer = 999
	spiel.wetter.naesse = 1.0 if regen else 0.0
	spiel.spieler.global_position = pos
	spiel.spieler.velocity = Vector3.ZERO
	var d := blick - (pos + Vector3(0, 1.65, 0))
	spiel.spieler.rotation.y = atan2(-d.x, -d.z)
	spiel.spieler.kamera.rotation.x = atan2(d.y, Vector2(d.x, d.z).length())
	for i in 14:
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s/%s.png" % [aus, name])

func pruefe(ok: bool, was: String) -> void:
	print(("OK    " if ok else "FEHLER ") + was)
