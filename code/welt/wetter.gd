extends "res://welt/wetter/aufbau.gd"
# Tageszeit und Regen im laufenden Spiel.

func uhr() -> String:
	return "%02d:%02d" % [int(stunde), int(fmod(stunde, 1.0) * 60)]

func aktualisieren(delta: float, spieler: Vector3) -> void:
	stunde = fmod(stunde + delta * 24.0 / Daten.TAGESDAUER, 24.0)
	regen_timer -= delta
	if regen_timer <= 0:
		regen = not regen
		regen_timer = randf_range(50, 90) if regen else randf_range(120, 220)
	naesse = move_toward(naesse, 1.0 if regen else 0.0, delta / (8.0 if regen else 40.0))
	var hoehe := sin((stunde - 6.0) / 12.0 * PI)
	var tag := clampf(hoehe * 3.0 + 0.3, 0.0, 1.0)
	nacht_wert = 1.0 - tag
	var abend := clampf(1.0 - absf(hoehe) * 2.5, 0.0, 1.0)
	var grau := naesse * 0.8
	sonne.rotation = Vector3(-maxf(asin(clampf(hoehe, -1, 1)) * 0.75, 0.3), 0.7 + (stunde / 24.0) * 1.5, 0)
	sonne.light_color = Color(0.45, 0.55, 0.85).lerp(Color(1.0, 0.95, 0.85).lerp(Color(1.0, 0.6, 0.3), abend), tag)
	sonne.light_energy = lerpf(0.35, 1.15, tag) * (1.0 - grau * 0.7)
	var oben := Color(0.03, 0.05, 0.13).lerp(Color(0.22, 0.45, 0.82), tag).lerp(Color(0.3, 0.33, 0.38) * (0.15 + tag * 0.85), grau)
	var rand := Color(0.13, 0.17, 0.3).lerp(Color(0.68, 0.8, 0.93), tag).lerp(Color(0.95, 0.55, 0.35), abend).lerp(Color(0.5, 0.53, 0.58) * (0.15 + tag * 0.85), grau)
	himmel.set_shader_parameter("oben", oben)
	himmel.set_shader_parameter("horizont", rand)
	himmel.set_shader_parameter("wolken", lerpf(0.42, 0.85, naesse))
	himmel.set_shader_parameter("nacht", nacht_wert)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY if tag > 0.6 else Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.34, 0.4, 0.58).lerp(Color(0.75, 0.78, 0.85), tag)
	env.ambient_light_energy = lerpf(2.3, 0.8, tag)
	env.fog_light_color = rand
	env.fog_density = 0.0012 + naesse * 0.004
	env.volumetric_fog_enabled = nacht_wert > 0.2 or naesse > 0.3
	env.volumetric_fog_density = 0.004 * nacht_wert + 0.003 * naesse
	env.volumetric_fog_albedo = Color(0.75, 0.78, 0.85)
	env.volumetric_fog_length = 70.0
	nebel.density = 0.035 * nacht_wert + 0.02 * naesse
	RenderingServer.global_shader_parameter_set("naesse", naesse)
	RenderingServer.global_shader_parameter_set("nachtlicht", nacht_wert)
	tropfen.emitting = regen
	tropfen.position = spieler + Vector3(0, 12, 0)
	for k in Mat.cache:
		if k.begins_with("gehweg"):
			var mat: StandardMaterial3D = Mat.cache[k]
			mat.roughness = lerpf(1.0, 0.25, naesse)
	spiegel.aktualisieren(get_viewport().get_camera_3d(), env, naesse)
	if stadt:
		stadt.nacht(nacht_wert)
