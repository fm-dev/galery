import Image from "next/image";

export function BrandImage({
  variant = "mark",
  width,
  height,
  alt = "",
}: {
  variant?: "mark" | "logo";
  width: number;
  height: number;
  alt?: string;
}) {
  return (
    <span className="brand-image" style={{ width, maxWidth: "100%" }}>
      <Image
        className="brand-light"
        src={`/brand/aya-iyan-${variant}.svg`}
        width={width}
        height={height}
        alt={alt}
        unoptimized
      />
      <Image
        className="brand-dark"
        src={`/brand/aya-iyan-${variant}-dark.svg`}
        width={width}
        height={height}
        alt={alt}
        unoptimized
      />
    </span>
  );
}
