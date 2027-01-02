extends Node3D
# Alle Geräusche: Stadt, Regen, Fluss, Autos, Schritte, Hunde, Gemurmel.
var spiel: Node
var tag: AudioStreamPlayer
var nacht: AudioStreamPlayer
var regen: AudioStreamPlayer
var fluss: AudioStreamPlayer3D
var vorrat := []
var naechster := 0
var motoren := []          # wenige Motorgeräusche, die immer bei den nächsten Autos sitzen
var schritt := 0.0
var leute_schritt := 0.0
var bellen := 8.0

static func ton(name: String) -> AudioStream:
	var p := "res://assets/klang/" + name
	return load(p + (".ogg" if ResourceLoader.exists(p + ".ogg") else ".wav"))

func _ready() -> void:
	tag = _dauer("tag", -14)
	nacht = _dauer("nacht", -14)
	regen = _dauer("regen", -60)
	fluss = AudioStreamPlayer3D.new()
	fluss.stream = ton("fluss")
	fluss.stream.loop = true
	fluss.unit_size = 5.0
	fluss.max_distance = 45.0
	fluss.autoplay = true
	add_child(fluss)
	for i in 14:
		var a := AudioStreamPlayer3D.new()
		a.max_distance = 50.0
		add_child(a)
		vorrat.append(a)
	var m: AudioStreamWAV = ton("motor").duplicate()
	m.loop_mode = AudioStreamWAV.LOOP_FORWARD
	m.loop_end = int(m.get_length() * m.mix_rate)
	for i in 5:
		var a := AudioStreamPlayer3D.new()
		a.stream = m
		a.unit_size = 4.0
		a.max_distance = 42.0
		a.volume_db = -6
		add_child(a)
		a.play(randf() * m.get_length())
		motoren.append(a)

func _dauer(name: String, db: float) -> AudioStreamPlayer:
	var a := AudioStreamPlayer.new()
	a.stream = ton(name)
	a.stream.loop = true
	a.volume_db = db
	a.autoplay = true
	add_child(a)
	return a

func spiele(name: String, pos: Vector3, db := 0.0, hoehe := 1.0) -> void:
	var a: AudioStreamPlayer3D = vorrat[naechster]
	naechster = (naechster + 1) % vorrat.size()
	a.stream = ton(name)
	a.position = pos
	a.volume_db = db
	a.unit_size = 6.0
	a.pitch_scale = maxf(0.05, hoehe * randf_range(0.95, 1.05))
	a.play()

func murmeln(pos: Vector3, weiblich: bool, laenge: int) -> void:
	spiele(("frau%d" if weiblich else "mann%d") % (randi() % 4 + 1), pos + Vector3(0, 1.6, 0), 4.0, 1.0 if laenge > 30 else 1.15)

func aktualisieren(delta: float, p: Vector3) -> void:
	var drinnen: bool = p.y < -20
	var n: float = spiel.wetter.nacht_wert
	var leise := -60.0 if drinnen else 0.0
	tag.volume_db = lerpf(tag.volume_db, maxf(-60, linear_to_db(maxf(0.001, 1.0 - n)) - 13 + leise), 0.08)
	nacht.volume_db = lerpf(nacht.volume_db, maxf(-60, linear_to_db(maxf(0.001, n)) - 11 + leise), 0.08)
	regen.volume_db = lerpf(regen.volume_db, (-9.0 if spiel.wetter.regen else -60.0) + leise * 0.5, 0.05)
	fluss.position = Vector3(clampf(p.x, spiel.stadt.FLUSS_A, spiel.stadt.FLUSS_B), -1.0, p.z)
	_motoren(p)
	_schritte(delta, p)
	_andere(delta, p, drinnen)

func _motoren(p: Vector3) -> void:
	var nah: Array = spiel.verkehr.autos.filter(func(a): return a["jetzt"] > 0.1 or a["zustand"] in ["fahrt", "weg"])
	nah.sort_custom(func(a, b): return a["n"].position.distance_squared_to(p) < b["n"].position.distance_squared_to(p))
	for i in motoren.size():
		var m: AudioStreamPlayer3D = motoren[i]
		if i >= nah.size():
			m.volume_db = -60
			continue
		var a: Dictionary = nah[i]
		m.position = a["n"].position + Vector3(0, 0.6, 0)
		m.volume_db = -5.0 if a["lang"] < 6 else 0.0
		m.pitch_scale = (0.55 + a["jetzt"] * 0.075) * (1.0 if a["lang"] < 6 else 0.7)
		if a["steht"] > 2.0 and fmod(a["steht"], 5.0) < 0.03:
			spiele("hupe%d" % (spiel.verkehr.autos.find(a) % 3 + 1), m.position, 2.0)
			a["steht"] += 0.05

func _boden(p: Vector3) -> String:
	if spiel.stadt.wasser_bei(p) > p.y:
		return "wasser%d" % (randi() % 3 + 1)
	if p.y < -20:
		return "holz%d" % (randi() % 2 + 1)
	if p.y < 0.3 and spiel.stadt.ist_wiese(p):
		return "gras%d" % (randi() % 3 + 1)
	return "stein%d" % (randi() % 3 + 1)

func _schritte(delta: float, p: Vector3) -> void:
	var s: CharacterBody3D = spiel.spieler
	var v := Vector2(s.velocity.x, s.velocity.z).length()
	if v > 0.6 and s.is_on_floor() and not s.faehrt:
		schritt -= delta * v
		if schritt <= 0:
			schritt = 1.55 if v < 5 else 2.1
			spiele(_boden(p), p, -9.0)

func _andere(delta: float, p: Vector3, drinnen: bool) -> void:
	if drinnen:
		return
	leute_schritt -= delta
	if leute_schritt <= 0:
		leute_schritt = 0.27
		var l: Dictionary = spiel.leute.naechster(p, 9.0)
		if not l.is_empty() and l.has("weg") and l["zustand"] == "geht":
			spiele("stein%d" % (randi() % 3 + 1), l["n"].global_position, -13.0, 1.1)
	bellen -= delta
	if bellen <= 0:
		bellen = randf_range(6, 16)
		for l in spiel.leute.leute:
			if l.has("hund") and l["hund"].global_position.distance_to(p) < 22:
				spiele("hund%d" % (randi() % 3 + 1), l["hund"].global_position, 0.0)
				break
