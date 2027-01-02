extends "res://spiel/anzeige.gd"
# Satellitenbild für die Karte

# Satellitenbild der Stadt, einmal beim Start bei Tageslicht.
func _luftbild() -> void:
	var sv := SubViewport.new()
	sv.size = Vector2i(1000, 920)
	sv.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(sv)
	var cam := Camera3D.new()
	cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	cam.size = 230
	cam.far = 500
	cam.position = Vector3(0, 200, 0)
	cam.rotation.x = -PI / 2
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.8, 0.85, 0.95)
	e.ambient_light_energy = 0.8
	cam.environment = e
	sv.add_child(cam)
	cam.current = true
	wetter.sonne.directional_shadow_max_distance = 300
	for i in 6:
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var img := sv.get_texture().get_image()
	if img:
		ipad.luftbild = ImageTexture.create_from_image(img)
	wetter.sonne.directional_shadow_max_distance = 90
	sv.queue_free()
