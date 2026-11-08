import { CalculateMetadataFunction, Composition } from "remotion";
import { Promo, PromoProps, promoSchema } from "./Promo";
import { buildTimeline, FPS } from "./timeline";
import "./theme";

const calculateMetadata: CalculateMetadataFunction<PromoProps> = ({ props }) => {
  const timeline = buildTimeline(props.track);
  return {
    durationInFrames: timeline.totalFrames,
    props: { ...props, timeline },
    defaultOutName: `vazheban-track${props.track}`,
  };
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Promo"
    component={Promo}
    schema={promoSchema}
    durationInFrames={72 * FPS}
    fps={FPS}
    width={1920}
    height={1080}
    defaultProps={{ track: 1, siteUrl: "http://vazhebaan.ir/" } as PromoProps}
    calculateMetadata={calculateMetadata}
  />
);
