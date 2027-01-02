extends "res://spiel/luftbild.gd"
# iPad auf/zu, Jobs starten und beenden

func _story() -> void:
	intro = preload("res://story/intro.gd").new()
	intro.spiel = self
	intro.fertig.connect(func():
		intro = null
		spieler.kamera.current = true
		Speichern.intro_gesehen = true
		Speichern.speichern()
		_frei()
		melden("Öffne dein iPad mit %s" % OS.get_keycode_string(Speichern.tasten["ipad"])))
	add_child(intro)

func _frei() -> void:
	spieler.frei = true
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func ipad_auf(seite: String) -> void:
	spieler.frei = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	ipad.oeffnen(seite)

func ipad_zu() -> void:
	ipad.schliessen()
	_frei()

func job_starten(id: String) -> void:
	if job != null:
		return
	job = load("res://jobs/%s.gd" % id).new()
	for j in Daten.JOBS:
		if j["id"] == id:
			job.daten = j
	job.zeit = job.daten["zeit"]
	add_child(job)
	job.starten(stadt)
	job.fertig.connect(_job_fertig)
	ipad_zu()
	melden(job.daten["text"])

func _job_fertig(lohn: float, n: int, von: int) -> void:
	Speichern.geld += lohn
	Speichern.verdient += lohn
	Speichern.speichern()
	melden("Job beendet: %d von %d, +%.2f €" % [n, von, lohn])
	job.queue_free()
	job = null
