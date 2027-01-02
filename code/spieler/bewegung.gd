extends CharacterBody3D
# Sonderbewegungen: Klettern, Schwimmen, Trampolin, Schaukeln, Rutschen.
var kamera: Camera3D
var frei := false
var faehrt := false
var maeht := false       # schiebt gerade den Rasenmäher
var betrunken := 0.0     # Promille im Spiel
var sonder := Callable() # läuft gerade eine Sonderbewegung, steuert sie den Spieler
var schwimmt := false
var tauch := 0.0

func _spiel() -> Node:
	return get_parent()

func _leer(p: Vector3) -> bool:
	var q := PhysicsShapeQueryParameters3D.new()
	var k := CapsuleShape3D.new()
	k.radius = 0.28
	k.height = 1.5
	q.shape = k
	q.transform = Transform3D(Basis(), p + Vector3(0, 0.95, 0))
	q.exclude = [get_rid()]
	return get_world_3d().direct_space_state.intersect_shape(q, 1).is_empty()

# Hochziehen: vorne ist etwas im Weg, oben drauf ist Platz.
func klettern_versuchen(hoehe: float) -> bool:
	var vor := -global_transform.basis.z
	var welt := get_world_3d().direct_space_state
	for weit in ([0.75, 1.1] if hoehe < 2.0 else [0.9, 1.3, 1.7]):
		var oben: Vector3 = global_position + vor * weit + Vector3(0, hoehe + 0.3, 0)
		var q := PhysicsRayQueryParameters3D.create(oben, oben - Vector3(0, hoehe, 0), 0xffffffff, [get_rid()])
		var t := welt.intersect_ray(q)
		if t.is_empty() or t["normal"].y < 0.6:
			continue
		var ziel: Vector3 = t["position"] + Vector3(0, 0.04, 0)
		if ziel.y - global_position.y < 0.35 or not _leer(ziel):
			continue
		var start := global_position
		_bahn([start, Vector3(start.x, ziel.y + 0.1, start.z) + vor * 0.1, ziel], 4.2)
		return true
	return false

func rutschen(punkte: Array, tempo := 3.4) -> void:
	_bahn(punkte, tempo)

func _bahn(punkte: Array, tempo: float) -> void:
	var st := {"i": 1}
	global_position = punkte[0]
	sonder = func(delta: float) -> void:
		velocity = Vector3.ZERO
		var rest := tempo * delta
		while rest > 0 and st["i"] < punkte.size():
			var d: Vector3 = punkte[st["i"]] - global_position
			if d.length() <= rest:
				global_position = punkte[st["i"]]
				rest -= d.length()
				st["i"] += 1
			else:
				global_position += d.normalized() * rest
				rest = 0
		if st["i"] >= punkte.size():
			sonder = Callable()

# Schaukel: W/S zum Schwung holen, Leertaste oder E zum Abspringen.
func schaukeln(d: Node3D) -> void:
	var st := {"w": 0.25, "v": 0.0, "alt": 0.0}
	var seite := d.global_transform.basis
	rotation.y = seite.get_euler().y
	sonder = func(delta: float) -> void:
		var schub := Input.get_axis("zurueck", "vor") if frei else 0.0
		st["v"] += (-4.9 * sin(st["w"]) + schub * 1.3 * (1.0 if st["v"] >= 0 else -1.0) * (1.0 if absf(st["v"]) > 0.05 or schub == 0 else 2.0)) * delta
		st["v"] *= 1.0 - 0.12 * delta
		st["w"] = clampf(st["w"] + st["v"] * delta, -1.25, 1.25)
		d.rotation = Vector3(st["w"], seite.get_euler().y, 0)
		var sitz: Vector3 = d.global_position + seite * Vector3(0, -cos(st["w"]) * 1.8, -sin(st["w"]) * 1.8)
		global_position = sitz - Vector3(0, 0.72, 0)
		velocity = Vector3.ZERO
		if frei and Input.is_action_just_pressed("springen"):
			sonder = Callable()
			velocity = seite * Vector3(0, 2.5 + absf(sin(st["w"])) * 2.0, -st["v"] * 2.4)
			var tw := d.create_tween()
			tw.tween_property(d, "rotation:x", 0.0, 1.6).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)

func _schwimmen(delta: float, v: Vector2, hoehe: float) -> void:
	if not schwimmt and velocity.y < -2.5:
		_spiel().klang.spiele("platsch", global_position, 2.0)
	schwimmt = true
	var richtung := (kamera.global_transform.basis * Vector3(v.x, 0, v.y))
	var tempo := 3.0 if Input.is_action_pressed("rennen") else 2.0
	var taucht := richtung.y < -0.45 and v.y < 0
	velocity.x = move_toward(velocity.x, richtung.x * tempo, 7 * delta)
	velocity.z = move_toward(velocity.z, richtung.z * tempo, 7 * delta)
	var ziel := hoehe - 1.42 + sin(Time.get_ticks_msec() * 0.0022) * 0.05
	if taucht:
		velocity.y = move_toward(velocity.y, richtung.y * tempo, 8 * delta)
	else:
		velocity.y = move_toward(velocity.y, clampf((ziel - global_position.y) * 3.0, -1.5, 2.2), 14 * delta)
	if frei and Input.is_action_pressed("springen") and is_on_wall():
		if klettern_versuchen(3.4):
			_spiel().klang.spiele("wasser1", global_position)

func _trampolin() -> bool:
	for f in _spiel().stadt.federn:
		var m: Vector3 = f[0]
		if Vector2(global_position.x - m.x, global_position.z - m.z).length() < f[1] and absf(global_position.y - m.y) < 0.25 and is_on_floor():
			velocity.y = 8.8 if Input.is_action_pressed("springen") else 5.6
			_spiel().klang.spiele("feder", m, 0.0)
			var tuch: Node3D = f[3]
			var tw := tuch.create_tween()
			tw.tween_property(tuch, "position:y", m.y - 0.22, 0.07)
			tw.tween_property(tuch, "position:y", m.y, 0.5).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)
			return true
	return false
