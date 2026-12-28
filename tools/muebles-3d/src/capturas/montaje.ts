import sharp from 'sharp';

const ALTO = 800;
const SEPARACION = 8;

/**
 * Writes one image with the real photo on the left and the model on the right, at the same height.
 *
 * @param foto - Path of the real photo; its EXIF orientation is applied.
 * @param captura - Screenshot of the model.
 * @param destino - Path of the PNG to write.
 */
export async function ponerAlLado(foto: string, captura: Buffer, destino: string): Promise<void> {
  const [izquierda, derecha] = await Promise.all(
    [sharp(foto).autoOrient(), sharp(captura)].map((imagen) =>
      imagen.resize({ height: ALTO }).png().toBuffer({ resolveWithObject: true }),
    ),
  );
  const mitad = izquierda.info.width + SEPARACION;
  await sharp({
    create: { width: mitad + derecha.info.width, height: ALTO, channels: 3, background: '#fff' },
  })
    .composite([
      { input: izquierda.data, left: 0, top: 0 },
      { input: derecha.data, left: mitad, top: 0 },
    ])
    .png()
    .toFile(destino);
}
