import React from "react";
import { View } from "react-native";
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";

const colors = {
  ink: "#69583F",
  cream: "#FFF9E9",
  crust: "#D6A96C",
  toast: "#EAC48C",
  green: "#78915F",
  leaf: "#A3B77B",
  carrot: "#CD7547",
  tomato: "#B95740",
};

const descriptions: Record<string, string> = {
  "rainbow-chickpea-wraps":
    "Illustration of two soft wraps filled with chickpeas, lettuce, and shredded carrot on a ceramic plate.",
  "banana-yogurt-bowl":
    "Illustration of a bowl of plain yogurt topped with banana pieces, with a spoon beside it.",
  "cucumber-cream-cheese-sandwich":
    "Illustration of a cucumber and cream cheese sandwich with green cucumber rounds on a plate.",
  "warm-pita-pizza":
    "Illustration of a small golden pita pizza topped with tomato sauce, melted cheese, and green pepper.",
};

function Plate() {
  return (
    <G>
      <Ellipse
        cx={163}
        cy={151}
        rx={117}
        ry={67}
        fill="#6F6959"
        opacity={0.09}
      />
      <Ellipse
        cx={159}
        cy={138}
        rx={118}
        ry={72}
        fill="#FFFDF4"
        stroke="#E6E1CD"
        strokeWidth={2}
      />
      <Ellipse
        cx={159}
        cy={137}
        rx={99}
        ry={56}
        fill="none"
        stroke="#E6E1CD"
        strokeWidth={2}
      />
      <Path
        d="M72 163Q90 187 124 191"
        fill="none"
        stroke="#D5DBC7"
        strokeWidth={3}
        strokeLinecap="round"
      />
    </G>
  );
}

function Wrap({ x, y, turn }: { x: number; y: number; turn: number }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${turn})`}>
      <Path
        d="M-35 -39Q0 -52 35 -38L29 59Q0 78 -27 57Z"
        fill={colors.toast}
        stroke={colors.ink}
        strokeWidth={2.3}
        strokeLinejoin="round"
      />
      <Path
        d="M-33 -34Q-45 -51 -24 -52Q-15 -71 0 -53Q19 -70 29 -52Q45 -51 34 -32Z"
        fill={colors.leaf}
        stroke={colors.green}
        strokeWidth={2}
      />
      <Ellipse cy={-34} rx={31} ry={17} fill="#E9D4AA" />
      {[-18, 0, 18].map((cx, i) => (
        <G key={cx}>
          <Circle
            cx={cx}
            cy={-37 + (i % 2) * 8}
            r={7}
            fill="#CBA267"
            stroke="#A6804B"
            strokeWidth={1.3}
          />
          <Path
            d={`M${cx - 4} ${-40 + (i % 2) * 8}q3 -2 5 1`}
            fill="none"
            stroke="#E8C992"
            strokeWidth={2}
          />
        </G>
      ))}
      <Path
        d="M-27 -29L-7 -38M6 -27L25 -39M-4 -45L14 -42"
        stroke={colors.carrot}
        strokeWidth={4.5}
        strokeLinecap="round"
      />
      <Path d="M-32 -23Q-4 -6 28 3L23 56Q0 68 -23 53Z" fill="#F5DCA7" />
      <Path
        d="M-27 10Q-6 34 25 38M-12 56L6 30"
        fill="none"
        stroke="#C19A60"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <G fill="#B28A53" opacity={0.5}>
        <Ellipse cx={-10} cy={-2} rx={3} ry={2} />
        <Ellipse cx={13} cy={13} rx={4} ry={2} />
        <Circle cx={-12} cy={42} r={2} />
      </G>
    </G>
  );
}

function Wraps() {
  return (
    <G>
      <Plate />
      <Wrap x={125} y={126} turn={-18} />
      <Wrap x={195} y={132} turn={19} />
      <Path
        d="M62 143q-19 -16 -26 0q14 10 26 0M66 145q-14 6 -10 16q13 2 10 -16"
        fill={colors.green}
      />
    </G>
  );
}

function Yogurt() {
  return (
    <G>
      <Ellipse
        cx={150}
        cy={193}
        rx={89}
        ry={17}
        fill="#6F6959"
        opacity={0.09}
      />
      <Path
        d="M57 107Q65 193 151 199Q235 194 245 107Z"
        fill="#7D9D91"
        stroke="#597C70"
        strokeWidth={2.5}
      />
      <Path
        d="M80 146Q97 178 126 182"
        fill="none"
        stroke="#B7CEBF"
        strokeWidth={5}
        strokeLinecap="round"
      />
      <Ellipse
        cx={151}
        cy={107}
        rx={94}
        ry={48}
        fill="#CAD9C9"
        stroke="#597C70"
        strokeWidth={2.5}
      />
      <Ellipse cx={151} cy={107} rx={82} ry={37} fill={colors.cream} />
      <Path
        d="M89 114Q126 92 172 111Q207 121 218 103M119 130Q143 141 165 130"
        fill="none"
        stroke="#EAE3CF"
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      {[
        [107, 98, -20],
        [137, 89, 8],
        [170, 91, 22],
        [197, 108, 32],
        [170, 121, -15],
        [134, 116, 12],
      ].map(([x, y, turn], i) => (
        <G key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <Ellipse
            rx={17}
            ry={12}
            fill="#E4C373"
            stroke="#C6A657"
            strokeWidth={1.3}
          />
          <Ellipse cy={-2} rx={15} ry={10} fill="#F4DF9E" />
          <Path
            d="M-4 -4L0 1L5 -3M0 1L-2 5"
            fill="none"
            stroke="#B99A58"
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        </G>
      ))}
      <G transform="translate(265 119) rotate(21)">
        <Rect x={-4} y={10} width={8} height={77} rx={4} fill="#A9ABA1" />
        <Ellipse
          cy={-4}
          rx={14}
          ry={22}
          fill="#C7CCC3"
          stroke="#939D91"
          strokeWidth={2}
        />
        <Path
          d="M-7 -14Q-13 1 -6 7"
          fill="none"
          stroke="#EBEEE4"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      </G>
    </G>
  );
}

function Cucumber({ x, y, r = 16 }: { x: number; y: number; r?: number }) {
  return (
    <G>
      <Ellipse cx={x} cy={y} rx={r} ry={r * 0.69} fill="#66824D" />
      <Ellipse
        cx={x}
        cy={y - 1}
        rx={r - 3}
        ry={(r - 3) * 0.69}
        fill="#CED9A0"
      />
      <Path
        d={`M${x - 4} ${y - 3}l3 3m4 -3l-2 4m-4 3l3 -1`}
        stroke="#F7EFC6"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    </G>
  );
}

function Sandwich() {
  return (
    <G>
      <Plate />
      <G transform="rotate(-10 148 131)">
        <Path
          d="M80 104L200 76L178 173L83 139Z"
          fill="#C99860"
          stroke={colors.ink}
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
        <Path
          d="M80 97L200 69L180 163L83 132Z"
          fill="#F2DFC0"
          stroke="#CBA274"
          strokeWidth={3.5}
          strokeLinejoin="round"
        />
        <Path d="M85 112L186 90L176 151L86 126Z" fill="#FFFBED" />
        <Path
          d="M85 121L119 125L150 142L178 140L177 150L147 153L117 135L85 130Z"
          fill={colors.green}
        />
        <Path
          d="M82 98L198 70L178 130Z"
          fill="#EBCB96"
          stroke="#B8915D"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <Path d="M93 98L184 77L171 119Z" fill="#F4DFB4" />
        <G fill="#C49C63">
          <Circle cx={127} cy={98} r={2} />
          <Circle cx={156} cy={97} r={2.5} />
          <Circle cx={170} cy={87} r={1.8} />
          <Circle cx={152} cy={110} r={1.5} />
        </G>
      </G>
      <Cucumber x={217} y={135} />
      <Cucumber x={228} y={154} />
      <Cucumber x={207} y={166} />
      <Path d="M68 170q-15 -12 -22 -1q12 12 22 1" fill={colors.leaf} />
    </G>
  );
}

function Pizza() {
  return (
    <G>
      <Plate />
      <Ellipse cx={159} cy={138} rx={87} ry={57} fill="#A77845" />
      <Path
        d="M71 126C75 93 113 74 155 75C204 72 247 96 247 128C249 159 208 185 158 181C112 184 72 161 71 126Z"
        fill={colors.crust}
        stroke="#B18A56"
        strokeWidth={2}
      />
      <Path
        d="M83 126C87 102 118 86 156 87C195 84 233 104 234 128C233 152 200 170 157 169C117 172 83 151 83 126Z"
        fill={colors.tomato}
      />
      <Path
        d="M93 126Q93 105 118 102L136 94L156 99L179 94L192 105L215 108L218 123L226 136L209 146L199 156L176 155L155 163L135 156L111 156L108 143L92 139Z"
        fill="#F4D989"
      />
      <Path
        d="M109 124Q121 108 136 117M167 108Q184 118 196 111M151 148Q176 135 197 143"
        fill="none"
        stroke="#FFF0BF"
        strokeWidth={5}
        strokeLinecap="round"
      />
      {[
        [115, 134, -20],
        [151, 111, 25],
        [189, 132, 20],
        [148, 149, -15],
      ].map(([x, y, turn], i) => (
        <G key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <Path
            d="M-10 4Q-16 -12 -2 -13Q12 -13 12 3"
            fill="none"
            stroke="#6C8A51"
            strokeWidth={6}
            strokeLinecap="round"
          />
          <Path
            d="M-10 4Q-15 -9 -2 -10Q8 -11 12 3"
            fill="none"
            stroke="#A7BB76"
            strokeWidth={2}
          />
        </G>
      ))}
      <G fill="#C99246">
        <Circle cx={132} cy={130} r={3} />
        <Circle cx={173} cy={130} r={2} />
        <Ellipse cx={208} cy={129} rx={3} ry={2} />
        <Circle cx={167} cy={154} r={2} />
      </G>
      <Path
        d="M88 111q3 -7 9 -10M229 142q-3 6 -9 9"
        fill="none"
        stroke="#EBD09B"
        strokeWidth={3}
        strokeLinecap="round"
      />
    </G>
  );
}

/** Original decorative recipe art. Preparation instructions remain in the guided steps. */
export default function MealArt({
  recipeId,
  size = 220,
}: {
  recipeId: string;
  size?: number;
}) {
  const label =
    descriptions[recipeId] || "Illustration of a meal on a ceramic plate.";
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ width: size, height: size * 0.75 }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 320 240">
        <G transform="rotate(-6 160 140)">
          <Path
            d="M54 77L251 63L270 200L69 212Z"
            fill="#FFFDF3"
            opacity={0.28}
          />
          <Line
            x1={73}
            y1={80}
            x2={88}
            y2={201}
            stroke="#8E9C7A"
            strokeWidth={1.5}
            opacity={0.22}
          />
          <Line
            x1={79}
            y1={79}
            x2={94}
            y2={200}
            stroke="#8E9C7A"
            strokeWidth={1.5}
            opacity={0.22}
          />
        </G>
        {recipeId === "rainbow-chickpea-wraps" ? (
          <Wraps />
        ) : recipeId === "banana-yogurt-bowl" ? (
          <Yogurt />
        ) : recipeId === "cucumber-cream-cheese-sandwich" ? (
          <Sandwich />
        ) : recipeId === "warm-pita-pizza" ? (
          <Pizza />
        ) : (
          <Plate />
        )}
      </Svg>
    </View>
  );
}
