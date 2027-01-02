class_name Mat
# PBR-Materialien: Albedo, Normal Map, Roughness und Ambient Occlusion.
static var cache := {}

static func tex(name: String) -> Texture2D:
	return load("res://assets/tex/" + name)

static func farbe(c: Color, rau := 0.8, metall := 0.0) -> StandardMaterial3D:
	var k := "f%s%s%s" % [c.to_html(), rau, metall]
	if not cache.has(k):
		var m := StandardMaterial3D.new()
		m.albedo_color = c
		m.roughness = rau
		m.metallic = metall
		cache[k] = m
	return cache[k]

static func leuchten(c: Color, staerke := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c.darkened(0.55)
	m.roughness = 0.15
	m.emission_enabled = true
	m.emission = c
	m.emission_energy_multiplier = staerke
	return m

static func flaeche(art: String, ton := Color.WHITE) -> StandardMaterial3D:
	var k := art + ton.to_html()
	if not cache.has(k):
		var m := StandardMaterial3D.new()
		m.albedo_color = ton
		m.albedo_texture = tex(art + "_color.jpg")
		m.normal_enabled = true
		m.normal_texture = tex(art + "_normal.jpg")
		if art != "gras" and art != "rinde":
			var orm := tex(art + "_orm.jpg")
			m.ao_enabled = true
			m.ao_texture = orm
			m.ao_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_RED
			m.roughness_texture = orm
			m.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GREEN
			m.roughness = 1.0
			if art == "metall":
				m.metallic = 1.0
				m.metallic_texture = orm
				m.metallic_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_BLUE
		else:
			m.roughness = 0.95
		m.uv1_triplanar = true
		m.uv1_world_triplanar = art != "metall"
		var s: float = {"gehweg": 0.45, "ziegel": 0.38, "putz": 0.3, "gras": 0.3, "dach": 0.5, "holz": 0.6, "metall": 0.9, "rinde": 1.0}[art]
		m.uv1_scale = Vector3(s, s, s)
		cache[k] = m
	return cache[k]
