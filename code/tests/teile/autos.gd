extends "res://tests/teile/schritt1.gd"
# Alle Autotypen nebeneinander

func autos_bilder() -> void:
	var y := 0.0
	var liste := ["limousine", "kompakt", "kombi", "suv", "sport", "transporter", "rettung", "bus"]
	var nr := [0, 1, 4, 3, 6, 5, 10, 2]
	for i in 8:
		var a := AutoModell.aus_mischung(nr[i])
		a.position = Vector3(64 + (i % 4) * 4.0, 0.05, 14 + (i / 4) * 30)
		a.position = Vector3(4 + i * 3.2, 0.06, 0.0)
		a.rotation.y = -PI / 2 + 0.0
		spiel.add_child(a)
		a.position = Vector3(0, 300, 0)
		a.set_meta("nr", i)
		spiel.wetter.stunde = 11.0
		var boden := Bau.kasten(spiel, Vector3(0, 299.5, 0), Vector3(40, 1, 40), Mat.farbe(Color(0.3, 0.3, 0.31), 0.9))
		var l: float = AutoModell.TYPEN[liste[i]]["lang"]
		await frei_bild("w%d" % i, Vector3(0, 300, 0) + Vector3(l * 0.5, l * 0.33 + 0.6, l * 0.95) if i % 2 == 0 else Vector3(0, 300, 0) + Vector3(-l * 0.5, l * 0.3 + 0.6, -l * 0.95), Vector3(0, 300.7, 0))
		a.free()
		boden.free()
	await frei_bild("w8", Vector3(-22, 4, 8), Vector3(-44, 0.5, -3))
