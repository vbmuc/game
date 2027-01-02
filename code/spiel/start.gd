extends Control
# Startbild: sucht eine neue Version, lädt sie und startet sie. Ohne Internet startet das Spiel einfach so.
const NOTIZ := "user://update.json"
var text: Label
var balken: ProgressBar
var adresse := Daten.UPDATE_ADRESSE
var http: HTTPRequest
var laedt := false

func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	for a in args:
		if a.begins_with("--update-adresse="):
			adresse = a.trim_prefix("--update-adresse=")
	if "--autotest" in args:
		_los.call_deferred()
		return
	_bild()
	# Liegt schon eine neuere, geprüfte Version auf der Platte?
	var n := _notiz()
	if int(n.get("version", 0)) > Daten.VERSION and int(n.get("versuche", 0)) < 2 and FileAccess.file_exists(_pfad(n["version"])):
		if _wechseln(n):
			return
	await get_tree().process_frame
	await _suchen()
	_los()

func _pfad(v) -> String:
	return "user://spiel_%d.pck" % int(v)

func _notiz() -> Dictionary:
	if FileAccess.file_exists(NOTIZ):
		var d = JSON.parse_string(FileAccess.get_file_as_string(NOTIZ))
		if d is Dictionary:
			return d
	return {}

# Diese Version läuft: Zähler für fehlgeschlagene Starts zurücksetzen.
static func laeuft() -> void:
	var d = JSON.parse_string(FileAccess.get_file_as_string(NOTIZ)) if FileAccess.file_exists(NOTIZ) else null
	if not (d is Dictionary) or int(d.get("version", 0)) <= Daten.VERSION:
		merken({"version": Daten.VERSION, "versuche": 0})

static func merken(d: Dictionary) -> void:
	var f := FileAccess.open(NOTIZ, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(d))

func _wechseln(n: Dictionary) -> bool:
	n["versuche"] = int(n.get("versuche", 0)) + 1
	merken(n)
	var pid := OS.create_process(OS.get_executable_path(), ["--main-pack", ProjectSettings.globalize_path(_pfad(n["version"])), "--"] + Array(OS.get_cmdline_user_args()))
	if pid > 0:
		get_tree().quit()
		return true
	return false

func _suchen() -> void:
	http = HTTPRequest.new()
	http.timeout = 6.0
	add_child(http)
	text.text = "Suche nach Updates …"
	if http.request(adresse + "version.json?t=%d" % int(Time.get_unix_time_from_system())) != OK:
		return
	var a: Array = await http.request_completed
	if a[0] != HTTPRequest.RESULT_SUCCESS or a[1] != 200:
		return
	var v = JSON.parse_string(a[3].get_string_from_utf8())
	if not (v is Dictionary) or int(v.get("version", 0)) <= Daten.VERSION:
		return
	var n := _notiz()
	if int(n.get("version", 0)) == int(v["version"]) and int(n.get("versuche", 0)) >= 2:
		return   # diese Version startet hier nicht, also bei der alten bleiben
	var ziel := _pfad(v["version"])
	http.queue_free()
	http = HTTPRequest.new()
	http.timeout = 0.0
	http.download_file = ziel
	add_child(http)
	if http.request(adresse + String(v["datei"])) != OK:
		return
	laedt = true
	balken.visible = true
	text.text = "Neues Update wird geladen …\n" + String(v.get("neu", ""))
	a = await http.request_completed
	laedt = false
	if a[0] != HTTPRequest.RESULT_SUCCESS or a[1] != 200 or FileAccess.get_sha256(ziel) != String(v["sha256"]):
		DirAccess.remove_absolute(ziel)
		text.text = "Update hat nicht geklappt, ich starte die vorhandene Version."
		await get_tree().create_timer(1.5).timeout
		return
	for alt in DirAccess.get_files_at("user://"):
		if alt.begins_with("spiel_") and alt.ends_with(".pck") and alt != ziel.get_file():
			DirAccess.remove_absolute("user://" + alt)
	text.text = "Update fertig, das Spiel startet neu …"
	if _wechseln({"version": int(v["version"]), "versuche": 0}):
		await get_tree().create_timer(30).timeout

func _process(_d: float) -> void:
	if laedt and http.get_body_size() > 0:
		balken.value = 100.0 * http.get_downloaded_bytes() / http.get_body_size()

func _los() -> void:
	if text:
		text.text = "Die Stadt wird gebaut …"
		balken.visible = false
		await get_tree().process_frame
		await get_tree().process_frame
	get_tree().change_scene_to_file("res://main.tscn")

func _bild() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	var h := ColorRect.new()
	h.color = Color(0.06, 0.09, 0.13)
	h.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(h)
	var v := VBoxContainer.new()
	v.set_anchors_preset(Control.PRESET_CENTER)
	v.grow_horizontal = Control.GROW_DIRECTION_BOTH
	v.grow_vertical = Control.GROW_DIRECTION_BOTH
	v.add_theme_constant_override("separation", 24)
	add_child(v)
	var titel := Label.new()
	titel.text = "Vom Sofa zum Chef"
	titel.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	titel.add_theme_font_size_override("font_size", 72)
	v.add_child(titel)
	text = Label.new()
	text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	text.add_theme_font_size_override("font_size", 24)
	v.add_child(text)
	balken = ProgressBar.new()
	balken.custom_minimum_size = Vector2(620, 30)
	balken.visible = false
	v.add_child(balken)
	var nr := Label.new()
	nr.text = "Version %d" % Daten.VERSION
	nr.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	nr.modulate.a = 0.5
	v.add_child(nr)
