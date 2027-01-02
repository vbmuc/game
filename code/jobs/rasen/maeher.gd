extends "res://jobs/rasen/motor.gd"
# Aussehen des Rasenmähers

func _maeher_bauen() -> void:
	maeher = Node3D.new()
	add_child(maeher)
	maeher.visible = false
	var rot := Mat.farbe(Color(0.75, 0.05, 0.04), 0.25, 0.4)
	var schwarz := Mat.farbe(Color(0.03, 0.03, 0.035), 0.6, 0.3)
	var chrom := Mat.farbe(Color(0.65, 0.67, 0.7), 0.25, 1.0)
	var haut := Mat.farbe(Color(0.78, 0.55, 0.42), 0.7)
	Bau.kasten(maeher, Vector3(0, 0.2, 0), Vector3(0.66, 0.14, 0.78), rot)
	Bau.zylinder(maeher, Vector3(0, 0.2, -0.36), 0.33, 0.14, rot)
	Bau.kasten(maeher, Vector3(0, 0.3, -0.02), Vector3(0.44, 0.08, 0.5), rot)
	Bau.zylinder(maeher, Vector3(0, 0.41, -0.06), 0.17, 0.17, schwarz)
	Bau.zylinder(maeher, Vector3(0, 0.52, -0.06), 0.1, 0.06, chrom)
	Bau.kasten(maeher, Vector3(0, 0.33, 0.5), Vector3(0.52, 0.3, 0.3), schwarz)   # Fangkorb
	for x in [-0.37, 0.37]:
		for z in [-0.3, 0.3]:
			var rad := Bau.zylinder(maeher, Vector3(x, 0.12, z), 0.12, 0.08, schwarz)
			rad.rotation.z = PI / 2
			Bau.kasten(rad, Vector3(0, -signf(x) * 0.045, 0), Vector3(0.15, 0.015, 0.03), chrom)
			raeder.append(rad)
	for x in [-0.26, 0.26]:
		var a := Vector3(x, 0.28, 0.34)
		var b := Vector3(x, 1.0, 0.95)
		var rohr := Bau.kasten(maeher, (a + b) / 2, Vector3(0.035, 0.035, a.distance_to(b)), chrom)
		rohr.rotation.x = -atan2(b.y - a.y, b.z - a.z)
		Bau.kugel(maeher, b + Vector3(0, 0.02, 0.02), 0.055, haut)   # Hand
		var arm := Bau.kasten(maeher, b + Vector3(x * 0.25, -0.03, 0.18), Vector3(0.075, 0.075, 0.36), Mat.farbe(Color(0.12, 0.2, 0.34), 0.8))
		arm.rotation = Vector3(0.25, signf(x) * 0.25, 0)
	Bau.kasten(maeher, Vector3(0, 1.0, 0.95), Vector3(0.62, 0.045, 0.045), schwarz)
	schnipsel = CPUParticles3D.new()
	schnipsel.position = Vector3(0.38, 0.16, 0.05)
	var q := QuadMesh.new()
	q.size = Vector2(0.035, 0.014)
	var gm := StandardMaterial3D.new()
	gm.albedo_color = Color(0.3, 0.55, 0.1)
	gm.cull_mode = BaseMaterial3D.CULL_DISABLED
	q.material = gm
	schnipsel.mesh = q
	schnipsel.amount = 140
	schnipsel.lifetime = 0.7
	schnipsel.local_coords = false
	schnipsel.direction = Vector3(1, 0.6, 0.3)
	schnipsel.spread = 28.0
	schnipsel.initial_velocity_min = 1.0
	schnipsel.initial_velocity_max = 2.6
	schnipsel.gravity = Vector3(0, -6, 0)
	schnipsel.angular_velocity_max = 600.0
	schnipsel.angle_max = 360.0
	schnipsel.emitting = false
	maeher.add_child(schnipsel)
	ton = AudioStreamPlayer.new()
	ton.stream = _motor()
	ton.volume_db = -16.0
	add_child(ton)
