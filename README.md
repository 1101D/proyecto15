# API de Colores

Le das un color y te devuelve HEX, RGB, HSL, HSV, CMYK, su nombre en español, contraste para textos, paletas armónicas y una muestra en SVG.

- **Sin dependencias:** solo Node 18 o más nuevo.
- **Documentación interactiva** en `/`: cada ruta con botón *Probar* y su `curl`.
- Errores claros en español, **CORS**, **límite de pedidos por IP** y respuestas JSON.
- Sin token: solo calcula, no guarda nada.

![Documentación interactiva](captura-docs.png)

## Rutas

| Método | Ruta | Qué hace |
|---|---|---|
| `GET` | `/color/:valor` | Describir un color |
| `GET` | `/contraste` | Contraste de texto |
| `GET` | `/paleta/:valor` | Paleta armónica |
| `GET` | `/mezclar` | Mezclar dos colores |
| `GET` | `/aleatorio` | Color al azar |
| `GET` | `/nombres` | Nombres conocidos |
| `GET` | `/muestra/:valor.svg` | Muestra en imagen |
| `GET` | `/salud` | Estado del servicio |

## Ejemplos

```bash
curl https://.../color/008080            # todos los formatos + nombre
curl https://.../color/verde%20azulado   # también por nombre
curl "https://.../contraste?fondo=008080&texto=FFFFFF"
curl "https://.../paleta/008080?tipo=triada"
```

La muestra SVG sirve directo en HTML o Markdown:
`<img src="https://.../muestra/008080.svg">`

Usa la misma lógica que la app [ColorFoto](https://github.com/1101D/proyecto12)
(nombres comparados en CIELAB, como los percibe el ojo).

## Correr en tu computador

```bash
node servidor.mjs   # http://127.0.0.1:3103
npm test
```

## Instalar en un VPS

La carpeta [`despliegue/`](despliegue) trae:

- `api-colores.service`: servicio de **systemd** con límite de memoria (80 MB) y CPU,
  y encerrado para que solo pueda escribir en su carpeta de datos.
- `Caddyfile.fragmento`: el bloque para **Caddy**, que pone el HTTPS solo.

```bash
sudo useradd --system --no-create-home apis
sudo mkdir -p /opt/apis/colores /var/lib/apis/colores /etc/apis
sudo cp -r . /opt/apis/colores && sudo chown -R apis: /var/lib/apis/colores
sudo cp .env.ejemplo /etc/apis/colores.env   # y editar
sudo cp despliegue/api-colores.service /etc/systemd/system/
sudo systemctl enable --now api-colores
```

---
Proyecto 15 del portafolio de [dangrares.cl](https://dangrares.cl).
