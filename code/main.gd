extends "res://spiel/steuerung.gd"
# Verbindet alle Bereiche.

func _ready() -> void:
	test = "--autotest" in OS.get_cmdline_user_args()
	Speichern.aktiv = not test
	Speichern.laden()
	RenderingServer.global_shader_parameter_add("naesse", RenderingServer.GLOBAL_VAR_TYPE_FLOAT, 0.0)
	var leer := ImageTexture.create_from_image(Image.create(4, 4, false, Image.FORMAT_RGB8))
	RenderingServer.global_shader_parameter_add("spiegel_bild", RenderingServer.GLOBAL_VAR_TYPE_SAMPLER2D, leer)
	RenderingServer.global_shader_parameter_add("nachtlicht", RenderingServer.GLOBAL_VAR_TYPE_FLOAT, 0.0)
	stadt = load("res://welt/stadt.gd").new()
	add_child(stadt)
	wetter = preload("res://welt/wetter.gd").new()
	wetter.stadt = stadt
	add_child(wetter)
	verkehr = preload("res://autos/verkehr.gd").new()
	add_child(verkehr)
	leute = preload("res://leute/leute.gd").new()
	add_child(leute)
	spieler = preload("res://spieler/spieler.gd").new()
	spieler.position = stadt.vor_haus(stadt.zuhause, 1.0, 8.6, 0.1)
	spieler.rotation.y = stadt.zuhause["basis"].get_euler().y + PI / 2
	add_child(spieler)
	wiese = preload("res://welt/wiese.gd").new()
	wiese.einrichten(stadt.wiesen_maske())
	add_child(wiese)
	rasen = preload("res://jobs/rasen.gd").new()
	rasen.spiel = self
	add_child(rasen)
	dialog = load("res://spiel/dialog.gd").new()
	dialog.spiel = self
	add_child(dialog)
	klang = load("res://spiel/klang.gd").new()
	klang.spiel = self
	add_child(klang)
	ipad = preload("res://ipad/ipad.gd").new()
	ipad.spiel = self
	add_child(ipad)
	ipad.job_gewaehlt.connect(job_starten)
	ipad.job_abbrechen.connect(func(): job.beenden(); ipad.zeichnen())
	_anzeige()
	await _luftbild()
	bereit = true
	if not test:
		# Diese Version läuft: Zähler für fehlgeschlagene Starts löschen
		preload("res://spiel/start.gd").laeuft()
	if not Speichern.intro_gesehen and not test:
		_story()
	else:
		_frei()
	if test:
		add_child(load("res://tests/test.gd").new())

func _process(delta: float) -> void:
	if not bereit:
		return
	var p := spieler.global_position
	var pause: bool = ipad.offen
	# Die Stadt lebt weiter, auch wenn das iPad offen ist
	if true:
		wetter.aktualisieren(delta if intro == null else 0.0, p)
		_stufen()
		verkehr.aktualisieren(delta, p if intro == null else Vector3(999, 0, 999), wetter.nacht_wert)
		leute.aktualisieren(delta, p)
		klang.aktualisieren(delta, p)
		dialog.aktualisieren(delta, p)
		if job != null and not pause:
			job.aktualisieren(delta)
	wiese.folgen(p)
	rasen.aktualisieren(delta, p, pause)
	var h := ""
	auftrag.get_parent().visible = intro == null
	if spieler.frei:
		if job != null:
			h = job.hinweis(p)
		if h == "":
			h = rasen.hinweis(p)
		if h == "" and not spieler.sonder.is_valid():
			var ding := _ding(p)
			if not ding.is_empty():
				h = ding["text"]
			elif not dialog.offen() and not leute.naechster(p).is_empty():
				h = "Ansprechen"
		if h != "":
			h = "[%s] %s" % [OS.get_keycode_string(Speichern.tasten["benutzen"]), h]
		elif spieler.nah_am_rad():
			h = "[%s] Aufsteigen" % OS.get_keycode_string(Speichern.tasten["fahrrad"])
	hinweis.text = h
	auftrag.text = ""
	if job != null and spieler.frei:
		auftrag.text = "%d/%d    %d:%02d" % [job.erledigt, job.ziele.size(), int(job.zeit) / 60, int(job.zeit) % 60]

func _stufen() -> void:
	if stufe >= 6:
		return
	var env: Environment = wetter.env
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	env.adjustment_enabled = false
	env.glow_enabled = stufe >= 4
	if stufe < 5:
		env.volumetric_fog_enabled = false
		env.fog_enabled = false
		stadt.staub_wolke.visible = false
	else:
		env.fog_enabled = true
		stadt.staub_wolke.visible = true
	if stufe < 3:
		RenderingServer.global_shader_parameter_set("naesse", 0.0)

func _unhandled_input(e: InputEvent) -> void:
	if not bereit or intro != null:
		return
	if e is InputEventKey and e.pressed and not e.echo:
		if e.is_action("karte"):
			if ipad.offen and ipad.seite == "karte":
				ipad_zu()
			else:
				ipad_auf("karte")
		elif e.is_action("ipad"):
			if ipad.offen:
				ipad_zu()
			else:
				ipad_auf("jobs")
		elif e.physical_keycode == KEY_ESCAPE:
			if ipad.offen:
				ipad_zu()
			else:
				ipad_auf("bank")
		elif spieler.frei and e.is_action("benutzen"):
			_benutzen(spieler.global_position)
		elif spieler.frei and e.is_action("fahrrad"):
			spieler.rad_wechseln()
	elif e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT and spieler.frei:
		if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
		elif job != null and not spieler.maeht:
			job.klick(spieler.kamera.global_position, -spieler.kamera.global_transform.basis.z)

# Nächste benutzbare Sache (Schaukel, Rutsche, Tür …)
func _ding(p: Vector3) -> Dictionary:
	var best := {}
	var d := 99.0
	for x in stadt.dinge:
		var e: float = x["pos"].distance_to(p)
		if e < x["r"] + 0.6 and e < d:
			d = e
			best = x
	return best

func _benutzen(p: Vector3) -> void:
	if spieler.sonder.is_valid() or dialog.offen():
		return
	if rasen.benutzen(p):
		return
	if job != null and job.hinweis(p) != "":
		job.benutzen(p)
		return
	var ding := _ding(p)
	if not ding.is_empty():
		ding["tun"].call(self)
		return
	var l: Dictionary = leute.naechster(p)
	if not l.is_empty():
		leute.ansprechen(l, false)
