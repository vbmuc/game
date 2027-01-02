class_name Leute
extends "res://leute/teile/laufen.gd"
# Wer wo in der Stadt ist.

func _ready() -> void:
	rng.seed = 11
	var stadt: Node = get_parent().stadt
	# Spaziergänger und Gassigeher auf den Gehwegen
	var namen := ["nord", "sued", "nord", "sued", "west", "mitte", "oben"]
	for i in 34:
		var name: String = namen[i % namen.size()]
		var weg := Strassen.versetzt(name, 5.1 if i % 2 == 0 else -5.1)
		var rund: bool = Strassen.wege()[name]["rund"]
		_laeufer("walk", weg, rund, rng.randf_range(1.05, 1.5), i % 4 == 0)
	for i in 4:
		_laeufer("run", Strassen.versetzt("nord" if i % 2 else "sued", 5.6), true, rng.randf_range(2.8, 3.4))
	# Parkspaziergang
	for i in 3:
		_laeufer("walk", PackedVector3Array([Vector3(72, 0, 10), Vector3(72, 0, 23), Vector3(66, 0, 30), Vector3(72, 0, 37), Vector3(72, 0, 53), Vector3(78, 0, 36), Vector3(89, 0, 30), Vector3(78, 0, 24)]), true, 1.1, i == 0)
	# Nachbarn, die sich vor dem Haus unterhalten oder aufs Handy schauen
	var haeuser: Array = stadt.haeuser.filter(func(h): return h["kasten_da"] and not h["zuhause"] and not stadt.gaerten.any(func(g): return g["haus"] == h))
	for i in mini(9, haeuser.size()):
		var h: Dictionary = haeuser[(i * 3) % haeuser.size()]
		var hm: Vector2 = h["m"]
		var ht := Transform3D(h["basis"], h["pos"])
		var mitte: Vector3 = stadt.vor_haus(h, -2.0, stadt._vorne_bei(ht, -2.0, hm, 3.0) + 0.9, 0.11)
		if i % 3 == 2:
			var f := _neu("handy")
			f.position = mitte
			f.rotation.y = rng.randf() * TAU
			_steher(f, "handy")
		else:
			for s in [-0.6, 0.6]:
				var f := _neu("talk" if s < 0 else "idle")
				var q: Vector3 = mitte + h["basis"].x * s
				f.position = q
				f.rotation.y = atan2(-(mitte.x - q.x), -(mitte.z - q.z))
				_steher(f, "talk" if s < 0 else "idle")
	# Auf den Parkbänken
	var baenke: Array = stadt.baenke()
	for i in [0, 3, 4]:
		var f := _neu("sit")
		f.scale = Vector3.ONE
		f.position = baenke[i] + Vector3(0, 0.0, 0.1)
		_steher(f, "sit")
