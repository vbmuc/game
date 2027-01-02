class_name Speichern
const PFAD := "user://spielstand.json"
static var geld := 0.0
static var verdient := 0.0
static var tasten := {}
static var intro_gesehen := false
static var aktiv := true

static func laden() -> void:
	for a in Daten.TASTEN:
		tasten[a] = Daten.TASTEN[a][1]
	if aktiv and FileAccess.file_exists(PFAD):
		var d = JSON.parse_string(FileAccess.get_file_as_string(PFAD))
		if d is Dictionary:
			geld = d.get("geld", 0.0)
			verdient = d.get("verdient", 0.0)
			intro_gesehen = d.get("intro", false)
			for a in d.get("tasten", {}):
				if tasten.has(a):
					tasten[a] = int(d["tasten"][a])
	anwenden()

static func anwenden() -> void:
	for a in tasten:
		if not InputMap.has_action(a):
			InputMap.add_action(a)
		InputMap.action_erase_events(a)
		var e := InputEventKey.new()
		e.physical_keycode = tasten[a]
		InputMap.action_add_event(a, e)

static func speichern() -> void:
	if not aktiv:
		return
	var f := FileAccess.open(PFAD, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify({"geld": geld, "verdient": verdient, "tasten": tasten, "intro": intro_gesehen}))
