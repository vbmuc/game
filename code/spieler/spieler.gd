extends "res://spieler/bewegung.gd"
# First-Person-Steuerung und Fahrrad.
var rad_welt: Node3D
var lenker: Node3D
var wippen := 0.0

func _ready() -> void:
	var cs := CollisionShape3D.new()
	var k := CapsuleShape3D.new()
	k.radius = 0.35
	k.height = 1.7
	cs.shape = k
	cs.position.y = 0.85
	add_child(cs)
	floor_snap_length = 0.4
	kamera = Camera3D.new()
	kamera.position.y = 1.65
	kamera.fov = 72
	kamera.far = 400
	add_child(kamera)
	rad_welt = _fahrrad()
	get_parent().add_child.call_deferred(rad_welt)
	lenker = Node3D.new()
	lenker.visible = false
	kamera.add_child(lenker)
	var metall := Mat.farbe(Color(0.1, 0.45, 0.75), 0.25, 0.7)
	var griff := Mat.farbe(Color(0.05, 0.05, 0.05), 0.8)
	Bau.kasten(lenker, Vector3(0, -0.52, -0.75), Vector3(0.62, 0.035, 0.035), metall)
	Bau.kasten(lenker, Vector3(0, -0.72, -0.82), Vector3(0.05, 0.42, 0.05), metall)
	for x in [-0.34, 0.34]:
		Bau.kasten(lenker, Vector3(x, -0.52, -0.73), Vector3(0.11, 0.05, 0.05), griff)

func _fahrrad() -> Node3D:
	var n := Node3D.new()
	var metall := Mat.farbe(Color(0.1, 0.45, 0.75), 0.25, 0.7)
	var gummi := Mat.farbe(Color(0.04, 0.04, 0.04), 0.9)
	for x in [-0.55, 0.55]:
		var t := MeshInstance3D.new()
		var tm := TorusMesh.new()
		tm.inner_radius = 0.28
		tm.outer_radius = 0.34
		t.mesh = tm
		t.material_override = gummi
		t.position = Vector3(x, 0.34, 0)
		t.rotation.x = PI / 2
		n.add_child(t)
	Bau.kasten(n, Vector3(0, 0.55, 0), Vector3(1.0, 0.05, 0.05), metall)
	Bau.kasten(n, Vector3(-0.25, 0.68, 0), Vector3(0.05, 0.45, 0.05), metall)
	Bau.kasten(n, Vector3(0.5, 0.72, 0), Vector3(0.05, 0.7, 0.05), metall)
	Bau.kasten(n, Vector3(-0.28, 0.92, 0), Vector3(0.28, 0.06, 0.12), gummi)
	Bau.kasten(n, Vector3(0.5, 1.07, 0), Vector3(0.05, 0.05, 0.55), gummi)
	var stadt: Node = get_parent().stadt
	n.position = stadt.vor_haus(stadt.zuhause, 4.2, 8.1, 0.11)
	n.rotation.y = stadt.zuhause["basis"].get_euler().y
	return n

func nah_am_rad() -> bool:
	return not faehrt and global_position.distance_to(rad_welt.position) < 2.5

func rad_wechseln() -> void:
	if faehrt:
		faehrt = false
		rad_welt.position = global_position + global_transform.basis.x * 0.9
		rad_welt.position.y = 0
		rad_welt.rotation.y = rotation.y + PI / 2
	elif nah_am_rad():
		faehrt = true
	rad_welt.visible = not faehrt
	lenker.visible = faehrt

func _input(e: InputEvent) -> void:
	if frei and e is InputEventMouseMotion:
		rotate_y(-e.relative.x * 0.0022)
		kamera.rotation.x = clampf(kamera.rotation.x - e.relative.y * 0.0022, -1.4, 1.4)

func _physics_process(delta: float) -> void:
	if sonder.is_valid():
		sonder.call(delta)
		return
	var v := Vector2.ZERO
	if frei:
		v = Input.get_vector("links", "rechts", "vor", "zurueck")
	if betrunken > 0.3:
		# Wanken: man läuft nicht mehr ganz geradeaus
		var z := Time.get_ticks_msec() * 0.001
		v = v.rotated(sin(z * 1.1) * 0.28 * betrunken) + Vector2(sin(z * 0.7), 0) * 0.12 * betrunken * v.length()
		kamera.rotation.z = sin(z * 0.9) * 0.05 * betrunken
	else:
		kamera.rotation.z = 0.0
	var hoehe: float = _spiel().stadt.wasser_bei(global_position)
	if hoehe > global_position.y + 0.75 and not faehrt:
		_schwimmen(delta, v, hoehe)
		move_and_slide()
		return
	schwimmt = false
	var tempo := 4.2
	if frei and Input.is_action_pressed("rennen"):
		tempo = 7.0
	if faehrt:
		tempo = 13.0 if Input.is_action_pressed("rennen") else 9.0
	if maeht:
		tempo = 2.6
	var ziel := transform.basis * Vector3(v.x, 0, v.y) * tempo
	var traege := 6.0 if faehrt else (30.0 if is_on_floor() else 8.0)
	velocity.x = move_toward(velocity.x, ziel.x, traege * delta * 2)
	velocity.z = move_toward(velocity.z, ziel.z, traege * delta * 2)
	velocity.y -= 14.0 * delta
	if frei and not faehrt and not maeht and Input.is_action_just_pressed("springen"):
		if is_on_floor():
			# vor einer Kante: hochziehen, sonst normal springen
			if not (v.y < 0 and klettern_versuchen(1.75)):
				velocity.y = 5.4
		elif v.y < 0:
			klettern_versuchen(1.5)
	if not faehrt:
		_trampolin()
	move_and_slide()
	if is_on_floor() and v.length() > 0 and not faehrt:
		wippen += delta * tempo * 2.0
		kamera.position.y = 1.65 + sin(wippen) * 0.035
