extends "res://jobs/rasen/tafel.gd"
# Motorgeräusch

# Motorgeräusch selbst erzeugt, als Endlosschleife.
func _motor() -> AudioStreamWAV:
	var rate := 22050
	var daten := PackedByteArray()
	daten.resize(rate * 2)
	var rng := RandomNumberGenerator.new()
	var r := 0.0
	for i in rate:
		var t := float(i) / rate
		r = lerpf(r, rng.randf_range(-1, 1), 0.3)
		var takt := fposmod(t * 48.0, 1.0)
		var w := (takt - 0.5) * 0.5 + exp(-takt * 7.0) * 0.45 + r * 0.25 + sin(t * TAU * 96.0) * 0.15
		daten.encode_s16(i * 2, int(clampf(w, -1, 1) * 22000))
	var s := AudioStreamWAV.new()
	s.format = AudioStreamWAV.FORMAT_16_BITS
	s.mix_rate = rate
	s.data = daten
	s.loop_mode = AudioStreamWAV.LOOP_FORWARD
	s.loop_end = rate
	return s
