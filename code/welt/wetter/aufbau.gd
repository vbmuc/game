extends Node3D
# Sonne, Himmel, Nebel, Farben, Regen einrichten
# Tag/Nacht, Regen, Nässe und der Kino-Look.
var stunde := 9.0
var regen := false
var naesse := 0.0
var regen_timer := 150.0
var stadt: Node
var env: Environment
var sonne: DirectionalLight3D
var nebel: FogMaterial
var himmel: ShaderMaterial
var spiegel: Node
var tropfen: GPUParticles3D
var nacht_wert := 0.0

func _ready() -> void:
	sonne = DirectionalLight3D.new()
	sonne.shadow_enabled = true
	sonne.directional_shadow_max_distance = 90.0
	add_child(sonne)
	env = Environment.new()
	var sky := Sky.new()
	himmel = ShaderMaterial.new()
	himmel.shader = preload("res://welt/himmel.gdshader")
	var nt := NoiseTexture2D.new()
	nt.width = 512
	nt.height = 512
	nt.seamless = true
	nt.noise = FastNoiseLite.new()
	nt.noise.frequency = 0.012
	nt.noise.fractal_octaves = 6
	himmel.set_shader_parameter("rauschen", nt)
	sky.sky_material = himmel
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_white = 6.0
	env.glow_enabled = true
	# warme Lichter, kühle Schatten
	var g := Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.25, 0.75, 1.0])
	g.colors = PackedColorArray([Color(0.0, 0.004, 0.018), Color(0.235, 0.247, 0.27), Color(0.768, 0.752, 0.73), Color(1.0, 0.985, 0.955)])
	var gt := GradientTexture1D.new()
	gt.gradient = g
	env.adjustment_color_correction = gt
	# Bodennebel
	var fv := FogVolume.new()
	fv.shape = RenderingServer.FOG_VOLUME_SHAPE_BOX
	fv.size = Vector3(250, 7, 230)
	fv.position.y = 3.0
	nebel = FogMaterial.new()
	nebel.density = 0.0
	nebel.height_falloff = 0.55
	nebel.edge_fade = 0.2
	fv.material = nebel
	add_child(fv)
	spiegel = preload("res://welt/spiegel.gd").new()
	add_child(spiegel)
	env.glow_hdr_threshold = 1.1
	env.glow_intensity = 0.7
	env.glow_bloom = 0.0
	env.ssao_enabled = true
	env.ssr_enabled = false
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.07
	env.adjustment_saturation = 1.12
	env.fog_enabled = true
	env.fog_height = 1.0
	env.fog_height_density = 0.02
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	tropfen = GPUParticles3D.new()
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(22, 1, 22)
	pm.direction = Vector3(0, -1, 0)
	pm.spread = 3.0
	pm.initial_velocity_min = 18.0
	pm.initial_velocity_max = 23.0
	tropfen.process_material = pm
	var q := BoxMesh.new()
	q.size = Vector3(0.007, 0.35, 0.007)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.7, 0.8, 0.95, 0.35)
	m.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_PIXEL_ALPHA
	m.distance_fade_min_distance = 1.5
	m.distance_fade_max_distance = 5.0
	q.material = m
	tropfen.draw_pass_1 = q
	tropfen.amount = 3500
	tropfen.lifetime = 0.8
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.adjustment_enabled = true
	env.glow_enabled = true
	env.fog_enabled = true
	if stadt and stadt.staub_wolke:
		stadt.staub_wolke.visible = nacht_wert > 0.1
	tropfen.emitting = false
	tropfen.visibility_aabb = AABB(Vector3(-40, -30, -40), Vector3(80, 40, 80))
	add_child(tropfen)
	aktualisieren(0.0, Vector3.ZERO)

func aktualisieren(_delta: float, _spieler: Vector3) -> void:
	pass   # wird in welt/wetter.gd ausgefüllt
