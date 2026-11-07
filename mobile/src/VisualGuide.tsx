import React, { useEffect, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Ellipse,
  G,
  Line,
  Path,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import type { Visual } from "./types";

const ink = "#355748";
const sage = "#96B58E";
const pale = "#DCE7D3";
const cream = "#FFF8E8";
const coral = "#D68D6E";
const water = "#85B4C3";

const labels: Record<Visual, string> = {
  wash: "Illustration: wash your hands with soap under running water.",
  measure:
    "Illustration, not to scale: one tablespoon is 15 millilitres; one teaspoon is 5 millilitres. Use measuring spoons.",
  cup: "Illustration, not to scale: a metric measuring cup with a 250 millilitre mark for one cup and a 125 millilitre mark for half a cup.",
  rinse:
    "Illustration: water runs through chickpeas in a colander over a sink.",
  mash: "Illustration: a fork presses chickpeas against the bottom of a bowl.",
  mix: "Illustration: a spoon stirs ingredients in a bowl.",
  spread:
    "Illustration: use the back of a spoon to spread a soft topping on bread.",
  fold: "Illustration: bring the bottom of a wrap up over the filling.",
  cut: "Illustration of a knife and cucumber on a cutting board. This picture is not a knife-skills lesson; ask a trusted helper if needed.",
  heat: "Illustration: an oven mitt beside a hot tray. Ask a trusted helper before handling hot cookware.",
  serve: "Illustration: a finished vegetable wrap on a plate.",
  gather:
    "Illustration: gather a can of chickpeas, carrot, lettuce, and a bowl before starting.",
};

function Bowl({ peas = false }: { peas?: boolean }) {
  return (
    <G>
      <Ellipse
        cx={160}
        cy={132}
        rx={84}
        ry={28}
        fill={cream}
        stroke={ink}
        strokeWidth={4}
      />
      {peas &&
        [110, 137, 164, 191, 213].map((x, i) => (
          <Circle
            key={x}
            cx={x}
            cy={126 + (i % 2) * 11}
            r={10}
            fill="#D8B979"
            stroke="#AE8B51"
            strokeWidth={1.5}
          />
        ))}
      <Path
        d="M76 133Q84 205 160 205Q236 205 244 133Q165 171 76 133Z"
        fill={sage}
        stroke={ink}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <Path
        d="M103 165Q116 186 143 189"
        fill="none"
        stroke="#DCE7D3"
        strokeWidth={6}
        strokeLinecap="round"
      />
    </G>
  );
}

function WaterDrops({
  frame,
  x = 160,
  y = 82,
}: {
  frame: number;
  x?: number;
  y?: number;
}) {
  return (
    <G fill={water}>
      {[0, 1, 2].map((i) => (
        <G
          key={i}
          transform={`translate(${x - 21 + i * 21} ${y + ((frame + i) % 3) * 9})`}
        >
          <Path d="M0 0Q-9 12 0 15Q9 12 0 0Z" />
        </G>
      ))}
    </G>
  );
}

function Drawing({ kind, frame }: { kind: Visual; frame: number }) {
  switch (kind) {
    case "cup":
      return (
        <G>
          <Path
            d="M217 78H244Q273 79 273 113Q273 145 239 146H225"
            fill="none"
            stroke={ink}
            strokeWidth={10}
            strokeLinejoin="round"
          />
          <Path
            d="M79 56H224L215 198H94L86 76L69 64Z"
            fill="#FBFCF3"
            stroke={ink}
            strokeWidth={4}
            strokeLinejoin="round"
          />
          <Path d="M91 137H219L215 198H95Z" fill="#E6D6B9" />
          <Path
            d="M80 56H225M94 198H215"
            stroke={ink}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <Line
            x1={181}
            y1={85}
            x2={216}
            y2={85}
            stroke={ink}
            strokeWidth={3}
          />
          <Line
            x1={181}
            y1={137}
            x2={213}
            y2={137}
            stroke={ink}
            strokeWidth={3}
          />
          <Line
            x1={199}
            y1={111}
            x2={215}
            y2={111}
            stroke={ink}
            strokeWidth={2}
          />
          <Line
            x1={197}
            y1={163}
            x2={212}
            y2={163}
            stroke={ink}
            strokeWidth={2}
          />
          <SvgText x={102} y={91} fill={ink} fontSize={19} fontWeight="700">
            250 mL
          </SvgText>
          <SvgText x={102} y={143} fill={ink} fontSize={19} fontWeight="700">
            125 mL
          </SvgText>
        </G>
      );
    case "measure":
      return (
        <G>
          <G transform="rotate(-18 105 130)">
            <Rect
              x={92}
              y={119}
              width={24}
              height={84}
              rx={12}
              fill={sage}
              stroke={ink}
              strokeWidth={3}
            />
            <Ellipse
              cx={104}
              cy={98}
              rx={38}
              ry={48}
              fill={cream}
              stroke={ink}
              strokeWidth={4}
            />
            <Ellipse cx={104} cy={96} rx={28} ry={36} fill="#E8D6AF" />
          </G>
          <G transform="rotate(18 226 146)">
            <Rect
              x={215}
              y={135}
              width={19}
              height={69}
              rx={9}
              fill={coral}
              stroke={ink}
              strokeWidth={3}
            />
            <Ellipse
              cx={225}
              cy={119}
              rx={26}
              ry={34}
              fill={cream}
              stroke={ink}
              strokeWidth={4}
            />
            <Ellipse cx={225} cy={118} rx={18} ry={24} fill="#E8D6AF" />
          </G>
          <SvgText
            x={93}
            y={31}
            fill={ink}
            fontSize={22}
            fontWeight="700"
            textAnchor="middle"
          >
            15 mL
          </SvgText>
          <SvgText
            x={236}
            y={59}
            fill={ink}
            fontSize={22}
            fontWeight="700"
            textAnchor="middle"
          >
            5 mL
          </SvgText>
        </G>
      );
    case "wash":
      return (
        <G>
          <Path
            d="M225 53V27H184Q159 27 159 53V67"
            fill="none"
            stroke={ink}
            strokeWidth={14}
            strokeLinecap="round"
          />
          <Path
            d="M147 70H173"
            stroke={ink}
            strokeWidth={9}
            strokeLinecap="round"
          />
          <WaterDrops frame={frame} />
          <G transform={`translate(${frame === 1 ? 3 : 0} 0)`}>
            <Path
              d="M66 151L111 114Q119 108 125 116L145 137L182 133Q195 134 194 146L178 172Q165 190 139 185L105 174L84 192Z"
              fill="#E9C3A3"
              stroke={ink}
              strokeWidth={3}
              strokeLinejoin="round"
            />
            <Path
              d="M256 155L211 122Q202 116 196 126L181 141L154 147Q140 152 149 163L177 183Q191 191 214 180L236 193Z"
              fill="#F2D3B5"
              stroke={ink}
              strokeWidth={3}
              strokeLinejoin="round"
            />
          </G>
          {[
            { x: 141, y: 118, r: 9 },
            { x: 163, y: 124, r: 11 },
            { x: 181, y: 114, r: 7 },
            { x: 134, y: 139, r: 6 },
            { x: 179, y: 143, r: 6 },
          ].map((b, i) => (
            <Circle
              key={i}
              cx={b.x}
              cy={b.y}
              r={b.r}
              fill="white"
              stroke={water}
              strokeWidth={2}
            />
          ))}
          <Rect
            x={33}
            y={59}
            width={46}
            height={59}
            rx={9}
            fill={pale}
            stroke={ink}
            strokeWidth={3}
          />
          <Path
            d="M45 59V45H70M57 45V35H77"
            stroke={ink}
            strokeWidth={5}
            fill="none"
            strokeLinecap="round"
          />
        </G>
      );
    case "rinse":
      return (
        <G>
          <Path
            d="M220 50V25H179Q160 25 160 46V61"
            stroke={ink}
            strokeWidth={12}
            fill="none"
            strokeLinecap="round"
          />
          <WaterDrops frame={frame} y={70} />
          <Rect
            x={33}
            y={172}
            width={254}
            height={43}
            rx={18}
            fill="#E1EBE9"
            stroke={water}
            strokeWidth={3}
          />
          <Path
            d="M69 126H251M79 127Q89 187 160 187Q232 187 242 127Z"
            fill={pale}
            stroke={ink}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <Ellipse
            cx={160}
            cy={126}
            rx={81}
            ry={24}
            fill={cream}
            stroke={ink}
            strokeWidth={3}
          />
          {[107, 132, 158, 184, 209].map((x, i) => (
            <Circle
              key={x}
              cx={x}
              cy={122 + (i % 2) * 9}
              r={9}
              fill="#DBBC7E"
            />
          ))}
          {[111, 135, 160, 185, 209].map((x) => (
            <Circle key={x} cx={x} cy={153} r={3} fill={ink} />
          ))}
          {[142, 160, 178].map((x) => (
            <Line
              key={x}
              x1={x}
              y1={187}
              x2={x}
              y2={198 + frame * 3}
              stroke={water}
              strokeWidth={3}
              strokeLinecap="round"
            />
          ))}
        </G>
      );
    case "mash":
      return (
        <G>
          <Bowl peas />
          <G transform={`translate(0 ${frame * 4}) rotate(-22 160 115)`}>
            <Path
              d="M160 35V110M145 82V108Q160 125 175 108V82M155 82V105M165 82V105"
              stroke={ink}
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <Path
              d="M160 32V64"
              stroke={coral}
              strokeWidth={12}
              strokeLinecap="round"
            />
          </G>
          <Path
            d="M211 66V96M203 87L211 96L219 87"
            fill="none"
            stroke={coral}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </G>
      );
    case "mix":
      return (
        <G>
          <Bowl />
          <G transform={`rotate(${(frame - 1) * 9} 161 132)`}>
            <Path
              d="M160 48V125"
              stroke={ink}
              strokeWidth={11}
              strokeLinecap="round"
            />
            <Path
              d="M160 48V91"
              stroke={coral}
              strokeWidth={13}
              strokeLinecap="round"
            />
            <Ellipse
              cx={160}
              cy={133}
              rx={17}
              ry={11}
              fill={coral}
              stroke={ink}
              strokeWidth={3}
            />
          </G>
          <Path
            d="M103 111C104 88 200 82 215 111M205 102L215 111L223 101"
            fill="none"
            stroke="#718B6D"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </G>
      );
    case "spread":
      return (
        <G>
          <Ellipse
            cx={157}
            cy={166}
            rx={111}
            ry={47}
            fill={cream}
            stroke="#DCD9C7"
            strokeWidth={3}
          />
          <Path
            d="M89 170L89 103Q70 80 95 66Q159 39 222 66Q245 80 225 104V170Z"
            fill="#C99C64"
            stroke={ink}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Path
            d="M101 158V99Q90 80 107 77Q157 56 210 77Q222 82 213 99V158Z"
            fill="#EFDBB5"
          />
          <Path
            d="M117 99Q153 79 194 98L202 142Q157 153 114 139Z"
            fill={pale}
          />
          <G transform={`translate(${(frame - 1) * 8} 0)`}>
            <Path
              d="M241 49L173 108"
              stroke={ink}
              strokeWidth={11}
              strokeLinecap="round"
            />
            <Path
              d="M240 49L204 79"
              stroke={coral}
              strokeWidth={14}
              strokeLinecap="round"
            />
            <Ellipse
              cx={165}
              cy={117}
              rx={25}
              ry={15}
              transform="rotate(-35 165 117)"
              fill={cream}
              stroke={ink}
              strokeWidth={3}
            />
          </G>
        </G>
      );
    case "fold":
      return (
        <G>
          <Ellipse
            cx={160}
            cy={130}
            rx={107}
            ry={83}
            fill="#F0D7A3"
            stroke="#B69A64"
            strokeWidth={3}
          />
          <Path
            d="M110 98Q121 79 139 95Q155 78 171 94Q191 79 205 103L196 151H119Z"
            fill={sage}
          />
          {[126, 149, 174, 192].map((x, i) => (
            <Circle
              key={x}
              cx={x}
              cy={112 + (i % 2) * 19}
              r={10}
              fill="#DBB77A"
            />
          ))}
          <Path
            d="M124 104L194 141M135 143L189 102"
            stroke={coral}
            strokeWidth={6}
            strokeLinecap="round"
          />
          <Path
            d={`M70 168Q160 ${frame === 2 ? 112 : 137} 250 168Q219 211 160 213Q101 211 70 168Z`}
            fill="#E5C58F"
            stroke="#B69A64"
            strokeWidth={3}
          />
          <Path
            d="M160 197V151M151 161L160 151L169 161"
            fill="none"
            stroke={ink}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </G>
      );
    case "cut":
      return (
        <G>
          <Rect
            x={38}
            y={75}
            width={245}
            height={126}
            rx={23}
            fill="#E8D2A8"
            stroke="#BBA077"
            strokeWidth={3}
          />
          <Rect x={50} y={114} width={8} height={40} rx={4} fill="#BBA077" />
          <Path
            d="M100 139H202Q228 139 228 160Q228 180 202 180H100Z"
            fill="#547B51"
            stroke={ink}
            strokeWidth={3}
          />
          {[99, 122, 145].map((x) => (
            <Ellipse
              key={x}
              cx={x}
              cy={159}
              rx={12}
              ry={21}
              fill="#BED19A"
              stroke="#547B51"
              strokeWidth={4}
            />
          ))}
          <G transform="rotate(-12 193 90)">
            <Path
              d="M183 51H207L215 131Q190 131 177 118Z"
              fill="#E0E6E3"
              stroke={ink}
              strokeWidth={3}
            />
            <Rect
              x={181}
              y={13}
              width={27}
              height={46}
              rx={7}
              fill={coral}
              stroke={ink}
              strokeWidth={3}
            />
          </G>
          <Path
            d="M54 37L61 24L68 37M61 29V48"
            stroke={coral}
            strokeWidth={4}
            fill="none"
            strokeLinecap="round"
          />
        </G>
      );
    case "heat":
      return (
        <G>
          <Rect
            x={101}
            y={107}
            width={175}
            height={87}
            rx={10}
            fill="#657D72"
            stroke={ink}
            strokeWidth={4}
          />
          <Rect x={112} y={118} width={151} height={60} rx={7} fill="#E5D0A7" />
          {[140, 183, 225].map((x) => (
            <Circle key={x} cx={x} cy={146} r={15} fill={coral} />
          ))}
          <Path
            d="M38 171V114Q38 94 52 94Q68 94 68 110V118L74 108Q87 99 94 112L87 153L91 188H44Z"
            fill={sage}
            stroke={ink}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Path
            d="M43 173H88M49 116L67 155M52 143L73 126"
            fill="none"
            stroke="#6F956B"
            strokeWidth={3}
          />
          {[139, 185, 231].map((x, i) => (
            <Path
              key={x}
              d={`M${x} 91q-12-13 0-25q12-13 0-25`}
              fill="none"
              stroke={coral}
              strokeWidth={4}
              strokeLinecap="round"
              opacity={frame === i ? 0.55 : 1}
            />
          ))}
        </G>
      );
    case "serve":
      return (
        <G>
          <Ellipse
            cx={160}
            cy={143}
            rx={113}
            ry={69}
            fill={cream}
            stroke="#DCD9C7"
            strokeWidth={3}
          />
          <Ellipse
            cx={160}
            cy={143}
            rx={92}
            ry={52}
            fill="none"
            stroke="#E7E3D4"
            strokeWidth={2}
          />
          <G transform="rotate(-17 153 130)">
            <Path
              d="M106 85Q151 67 200 85L186 179Q153 196 120 179Z"
              fill="#EDD3A0"
              stroke="#B69A64"
              strokeWidth={3}
            />
            <Path
              d="M110 95Q103 63 126 72Q143 50 157 73Q186 56 196 84L187 116H121Z"
              fill={sage}
            />
            <Path
              d="M121 83L181 107M132 110L176 79"
              stroke={coral}
              strokeWidth={5}
              strokeLinecap="round"
            />
            <Path
              d="M110 109L188 147L184 180Q155 195 121 179Z"
              fill="#F4DEB6"
              stroke="#B69A64"
              strokeWidth={2}
            />
          </G>
          <Path d="M233 157L263 173Q238 200 223 177Z" fill="#EBCB66" />
          <Path d="M237 164L255 174L233 178Z" fill="#FFF3BC" />
        </G>
      );
    case "gather":
      return (
        <G>
          <Rect
            x={43}
            y={70}
            width={58}
            height={115}
            rx={9}
            fill={pale}
            stroke={ink}
            strokeWidth={3}
          />
          <Ellipse
            cx={72}
            cy={70}
            rx={29}
            ry={9}
            fill={cream}
            stroke={ink}
            strokeWidth={3}
          />
          <Rect x={45} y={104} width={54} height={46} fill={cream} />
          {[59, 75, 87].map((x, i) => (
            <Circle
              key={x}
              cx={x}
              cy={120 + (i % 2) * 13}
              r={7}
              fill="#D7B478"
            />
          ))}
          <Path
            d="M127 102Q148 83 159 105L136 188Q121 176 127 102Z"
            fill={coral}
            stroke="#B66D4E"
            strokeWidth={3}
          />
          <Path
            d="M139 98L129 68M142 97L153 62M141 93L140 58"
            stroke="#729866"
            strokeWidth={7}
            strokeLinecap="round"
          />
          <Path
            d="M199 131Q171 106 189 89Q184 64 208 68Q226 44 243 68Q270 61 268 90Q290 105 266 130Z"
            fill={sage}
            stroke="#63845D"
            strokeWidth={3}
          />
          <Path
            d="M227 78V143M227 105L207 89M227 120L250 96"
            stroke="#63845D"
            strokeWidth={3}
            fill="none"
          />
          <Path
            d="M178 143Q182 192 230 192Q280 192 283 143Z"
            fill={cream}
            stroke={ink}
            strokeWidth={3}
          />
          <Ellipse
            cx={230}
            cy={143}
            rx={52}
            ry={12}
            fill={pale}
            stroke={ink}
            strokeWidth={3}
          />
        </G>
      );
  }
}

export default function VisualGuide({
  kind,
  size = 280,
  animate = false,
}: {
  kind: Visual;
  size?: number;
  animate?: boolean;
}) {
  const [reduceMotion, setReduceMotion] = useState(true);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (mounted) setReduceMotion(value);
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);
  useEffect(() => {
    if (
      !animate ||
      reduceMotion ||
      ["measure", "cup", "cut", "serve", "gather"].includes(kind)
    ) {
      setFrame(0);
      return;
    }
    const timer = setInterval(() => setFrame((value) => (value + 1) % 3), 650);
    return () => clearInterval(timer);
  }, [animate, reduceMotion, kind]);
  const width = Number.isFinite(size) ? Math.max(80, size) : 280;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={labels[kind]}
      style={[styles.frame, { width, height: width * 0.75 }]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 320 240">
        <Rect x={0} y={0} width={320} height={240} rx={25} fill="#F4F1E7" />
        <Ellipse cx={161} cy={210} rx={126} ry={12} fill="#DFE4D6" />
        <Drawing kind={kind} frame={frame} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    maxWidth: "100%",
    alignSelf: "center",
    overflow: "hidden",
    borderRadius: 22,
  },
});
