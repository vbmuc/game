extends "res://jobs/rasen/maeher.gd"
# Nachbar ansprechen und mähen.

func _ready() -> void:
	var stadt: Node = spiel.stadt
	var namen := [["Frau Yilmaz", "female07"], ["Herr Schneider", "male04"], ["Frau Wagner", "female10"]]
	var i := 0
	for g in stadt.gaerten:
		var h: Dictionary = g["haus"]
		var breite := int(ceil(stadt.RASEN.size.x / ZELLE))
		var tiefe := int(ceil(stadt.RASEN.size.y / ZELLE))
		var img := Image.create(breite, tiefe, false, Image.FORMAT_L8)
		var e := {"haus": h, "name": namen[i][0], "img": img, "tex": ImageTexture.create_from_image(img), "b": breite, "t": tiefe, "zahl": 0, "zustand": "offen", "warten": 0.0}
		var f: Node3D = Leute.figur(namen[i][1], "talk" if i == 1 else "idle")
		add_child(f)
		f.position = stadt.vor_haus(h, -1.9, g["zaun_z"] + 0.7, 0.11)
		f.rotation.y = h["basis"].get_euler().y + PI
		e["nachbar"] = f
		var schild := Bau.schild(self, f.position + Vector3(0, 2.25, 0), "", 56, Color(1.0, 0.88, 0.25))
		schild.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		schild.pixel_size = 0.0032
		schild.font_size = 48
		e["schild"] = schild
		gaerten.append(e)
		var m: ShaderMaterial = spiel.wiese.material
		m.set_shader_parameter("g%d" % i, Vector4(h["pos"].x, h["pos"].z, h["basis"].x.x, -h["basis"].x.z))
		m.set_shader_parameter("m%d" % i, e["tex"])
		i += 1
	spiel.wiese.material.set_shader_parameter("mitte_z", stadt.RASEN.get_center().y)
	spiel.wiese.material.set_shader_parameter("rasen_gr", stadt.RASEN.size)
	_maeher_bauen()
	_tafel_bauen()
	_schilder()

func _nah(p: Vector3) -> int:
	for i in gaerten.size():
		if gaerten[i]["nachbar"].position.distance_to(p) < 3.0:
			return i
	return -1

func hinweis(p: Vector3) -> String:
	var i := _nah(p)
	if i < 0 or gaerten[i]["zustand"] != "offen":
		return ""
	return "Mit %s sprechen" % gaerten[i]["name"]

# Liefert true, wenn die Taste hier etwas bewirkt hat.
func benutzen(p: Vector3) -> bool:
	var i := _nah(p)
	if i < 0 or gaerten[i]["zustand"] != "offen":
		return false
	gaerten[i]["zustand"] = "angenommen"
	aktiv = i
	_schilder()
	spiel.melden("%s: „Mähst du meinen Rasen? Du bekommst %d €.“" % [gaerten[i]["name"], LOHN])
	return true

func aktualisieren(delta: float, p: Vector3, pause: bool) -> void:
	zeigen -= delta
	for e in gaerten:
		if e["zustand"] == "fertig" and not pause:
			e["warten"] -= delta
			if e["warten"] <= 0 and p.distance_to(e["nachbar"].position) > 30:
				e["zustand"] = "offen"
				e["zahl"] = 0
				e["img"].fill(Color.BLACK)
				e["tex"].update(e["img"])
				_schilder()
	# Welcher angenommene Garten ist gerade unter den Füßen?
	var hier := -1
	for i in gaerten.size():
		if gaerten[i]["zustand"] == "angenommen" and spiel.stadt.RASEN.grow(2.2).has_point(_lokal(i, p)):
			hier = i
	var spieler: CharacterBody3D = spiel.spieler
	var an: bool = hier >= 0 and not pause and spieler.frei and not spieler.faehrt
	spieler.maeht = an
	maeher.visible = an
	schnipsel.emitting = false
	if an:
		aktiv = hier
		var vorn := -spieler.global_transform.basis.z
		var ort := spieler.global_position + vorn * 1.25
		var t := Time.get_ticks_msec() * 0.001
		maeher.position = Vector3(ort.x, 0.01 + sin(t * 70.0) * 0.004, ort.z)
		maeher.rotation.y = spieler.rotation.y
		var tempo := Vector2(spieler.velocity.x, spieler.velocity.z).length()
		for rad in raeder:
			rad.rotate_object_local(Vector3.UP, tempo * delta / 0.12)
		var schneidet := maehen(hier, ort)
		schnipsel.emitting = schneidet
		ton.pitch_scale = lerpf(ton.pitch_scale, 0.82 if schneidet else 1.0, minf(1.0, delta * 6.0))
		if not ton.playing:
			ton.play()
	elif ton.playing:
		ton.stop()
	tafel.visible = not pause and spiel.intro == null and (aktiv >= 0 or zeigen > 0)
	if tafel.visible:
		tafel_text.text = liste()
		balken.value = prozent(aktiv) if aktiv >= 0 else 100
