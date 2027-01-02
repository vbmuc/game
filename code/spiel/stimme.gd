class_name Stimme
# Gesprochene Sätze über die Windows-Stimmen. Ohne deutsche Stimme bleibt es beim Text.
static var frau := ""
static var mann := ""
static var gesucht := false

static func _suchen() -> void:
	gesucht = true
	if not DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH):
		return
	for v in DisplayServer.tts_get_voices():
		if not String(v["language"]).to_lower().begins_with("de"):
			continue
		var n := String(v["name"]).to_lower()
		if "stefan" in n or "conrad" in n or "male" in n.replace("female", "") or "michael" in n:
			mann = v["id"]
		else:
			frau = v["id"]
	if mann == "":
		mann = frau
	if frau == "":
		frau = mann

static func sagen(text: String, weiblich: bool, hoehe := 1.0, tempo := 1.05) -> bool:
	if not gesucht:
		_suchen()
	var id := frau if weiblich else mann
	if id == "":
		return false
	# Gibt es nur eine Stimme, klingt das andere Geschlecht höher oder tiefer
	if frau == mann:
		hoehe *= 1.15 if weiblich else 0.72
	DisplayServer.tts_stop()
	DisplayServer.tts_speak(text, id, 85, clampf(hoehe, 0.5, 1.6), tempo)
	return true

static func still() -> void:
	if gesucht and frau != "":
		DisplayServer.tts_stop()
