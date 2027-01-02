extends "res://welt/stadt/wiesenmaske.gd"
# Baut die Stadt in dieser Reihenfolge zusammen. Die Teile stehen in welt/stadt/.

func _ready() -> void:
	rng.seed = 2027
	fenster_mat = Mat.leuchten(Color(1.0, 0.72, 0.38), 0.0)
	fenster_mat.albedo_color = Color(0.14, 0.18, 0.22)
	fenster_mat.metallic = 0.7
	fenster_mat.roughness = 0.05
	lampen_mat = Mat.leuchten(Color(1.0, 0.85, 0.55), 0.0)
	bau = Haeuser.new()
	bau.welt = self
	bau.stadt = self
	bau.rng = rng
	for name in Strassen.wege():
		var p: PackedVector3Array = Strassen.wege()[name]["p"]
		for i in p.size() - 1:
			if (p[i].x - 48.0) * (p[i + 1].x - 48.0) <= 0 and p[i].x != p[i + 1].x:
				bruecken.append(p[i].z)
	_boden()
	_strassen()
	_feld_rechnen()
	_fluss()
	_grundstuecke()
	_park()
	_fuellen()
	_zaeune_bauen()
	_gehwege()
	_lampen()
	bau.abschliessen()
	_pflanzen()
	_rand()

func ladenschild(n: Node3D, pos: Vector3) -> void:
	var d: Array = [["BÄCKEREI", Color(1.0, 0.6, 0.15)], ["CAFÉ", Color(0.2, 0.9, 1.0)], ["APOTHEKE", Color(1.0, 0.2, 0.2)], ["BLUMEN", Color(0.6, 1.0, 0.3)], ["PIZZERIA", Color(1.0, 0.35, 0.2)], ["FRISEUR", Color(0.9, 0.4, 1.0)]][_laden % 6]
	_laden += 1
	var l := Bau.schild(n, pos, d[0], 90, d[1])
	l.outline_size = 0
	l.double_sided = false
	var rohr := Mat.leuchten(d[1], 0.3)
	Bau.kasten(n, pos - Vector3(0, 0.34, -0.02), Vector3(2.2, 0.05, 0.05), rohr)
	neon.append(rohr)

func _rand() -> void:
	for d in [[Vector3(-124, 2, 0), Vector3(1, 6, 232)], [Vector3(124, 2, 0), Vector3(1, 6, 232)], [Vector3(0, 2, -114), Vector3(250, 6, 1)], [Vector3(0, 2, 114), Vector3(250, 6, 1)]]:
		var sb := StaticBody3D.new()
		var cs := CollisionShape3D.new()
		var s := BoxShape3D.new()
		s.size = d[1]
		cs.shape = s
		sb.add_child(cs)
		sb.position = d[0]
		add_child(sb)

# Punkt vor dem Haus: x seitlich, z = Abstand vor der Hausmitte.
func vor_haus(h: Dictionary, x: float, z: float, y := 0.0) -> Vector3:
	return h["pos"] + h["basis"] * Vector3(x, y, z)

func nacht(staerke: float) -> void:
	fenster_mat.emission_energy_multiplier = staerke * 1.7
	staub_mat.albedo_color.a = staerke * 0.55
	staub_wolke.position.y = sin(Time.get_ticks_msec() * 0.0004) * 0.12
	lampen_mat.emission_energy_multiplier = staerke * 4.0
	for l in lampen_lichter:
		l.light_energy = staerke * 10.0
		l.visible = staerke > 0.05
	for n in neon:
		n.emission_energy_multiplier = 0.3 + staerke * 3.0
