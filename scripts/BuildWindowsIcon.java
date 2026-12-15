import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import javax.imageio.ImageIO;

/** Encodes the existing app artwork as a multi-resolution Windows ICO for jpackage. */
public final class BuildWindowsIcon {
    public static void main(String[] args) throws Exception {
        BufferedImage source = ImageIO.read(Path.of(args[0]).toFile());
        if (source == null) throw new IllegalArgumentException("App icon is not a readable image");
        int[] sizes = {16, 24, 32, 48, 64, 128, 256};
        List<byte[]> images = new ArrayList<>();
        for (int size : sizes) {
            BufferedImage image = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
            Graphics2D graphics = image.createGraphics();
            graphics.setRenderingHint(
                    RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.setRenderingHint(
                    RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            graphics.drawImage(source, 0, 0, size, size, null);
            graphics.dispose();
            ByteArrayOutputStream png = new ByteArrayOutputStream();
            ImageIO.write(image, "png", png);
            images.add(png.toByteArray());
        }
        int offset = 6 + sizes.length * 16;
        int length = offset + images.stream().mapToInt(bytes -> bytes.length).sum();
        ByteBuffer icon = ByteBuffer.allocate(length).order(ByteOrder.LITTLE_ENDIAN);
        icon.putShort((short) 0).putShort((short) 1).putShort((short) sizes.length);
        for (int index = 0; index < sizes.length; index++) {
            int size = sizes[index];
            byte[] png = images.get(index);
            icon.put((byte) (size == 256 ? 0 : size)).put((byte) (size == 256 ? 0 : size));
            icon.put((byte) 0).put((byte) 0).putShort((short) 1).putShort((short) 32);
            icon.putInt(png.length).putInt(offset);
            offset += png.length;
        }
        images.forEach(icon::put);
        Files.write(Path.of(args[1]), icon.array());
    }
}
