/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { test } from './utils/addon-test';
import { expect } from '@playwright/test';

test('tile shader tints artwork and annotations with the face and keeps dimming gentle', async ({
  page,
  request,
}) => {
  const url = new URL('/__tile-shader-test__', process.env.SKADI_URL).href;
  await page.route(url, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
  );
  await page.goto(url);
  const response = await request.get(new URL('/src/tile.frag', process.env.SKADI_URL).href);
  await expect(response).toBeOK();
  const samples = await page.evaluate(
    (source) => {
      const canvas = document.createElement('canvas');
      canvas.width = 8;
      canvas.height = 8;
      const gl = canvas.getContext('webgl2')!;
      if (!gl) throw new Error('WebGL2 is required');
      const compile = (type: number, text: string) => {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
          throw new Error(gl.getShaderInfoLog(shader)!);
        return shader;
      };
      const vertex = compile(
        gl.VERTEX_SHADER,
        `#version 300 es
      precision highp float;
      uniform float flags, surface;
      out vec2 backUV;
      out vec3 local, normalW, positionW;
      out float faceUp;
      flat out float rear;
      flat out vec4 paint, backCrop;
      void main(){
        vec2 points[3]=vec2[](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.));
        gl_Position=vec4(points[gl_VertexID],0.,1.);
        backUV=vec2(0.); local=positionW=vec3(0.); normalW=vec3(0.,1.,0.);
        faceUp=1.; rear=surface; paint=vec4(0.,flags,1.,0.); backCrop=vec4(0.,0.,1.,1.);
      }`
      );
      const fragment = compile(
        gl.FRAGMENT_SHADER,
        source.replace(
          '#include "lighting"',
          'float skadiLight(vec3 position,vec3 normal){return 1.;}'
        )
      );
      const program = gl.createProgram();
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw new Error(gl.getProgramInfoLog(program)!);
      gl.useProgram(program);
      gl.viewport(0, 0, 8, 8);
      gl.uniform2f(gl.getUniformLocation(program, 'tileSize'), 2, 3);
      gl.uniform2f(gl.getUniformLocation(program, 'faceSize'), 2, 3);
      gl.uniform3f(gl.getUniformLocation(program, 'eye'), 0, 20, 20);
      gl.uniform1f(gl.getUniformLocation(program, 'doraPhase'), -1);
      gl.uniform1i(gl.getUniformLocation(program, 'atlas'), 0);
      gl.uniform1i(gl.getUniformLocation(program, 'tileBack'), 0);
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const cases = [
        { name: 'face', surface: 0, pigment: [255, 255, 255, 255] },
        { name: 'value', surface: 2, pigment: [168, 50, 50, 255] },
        { name: 'number', surface: 2, pigment: [23, 16, 33, 255] },
        { name: 'outline', surface: 2, pigment: [255, 255, 255, 255] },
      ].map(({ name, surface, pigment }) => {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          1,
          1,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array(pigment)
        );
        gl.uniform1f(gl.getUniformLocation(program, 'surface'), surface);
        const colors = [0, 2, 8, 16, 32, 128].map((flags) => {
          gl.uniform1f(gl.getUniformLocation(program, 'flags'), flags);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          const pixel = new Uint8Array(4);
          gl.readPixels(4, 4, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          return { flags, rgb: Array.from(pixel).slice(0, 3), alpha: pixel[3] };
        });
        return { name, colors };
      });
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      return cases;
    },
    await response.text()
  );
  const tints = [
    { flags: 2, target: [0.15, 0.55, 1], strength: 0.45 },
    { flags: 8, target: [1, 0.18, 0.22], strength: 0.22 },
    { flags: 128, target: [1, 0.78, 0.3], strength: 0.35 },
  ];
  for (const { name, colors } of samples) {
    const normal = colors[0].rgb;
    for (const { flags, target, strength } of tints) {
      const pixel = colors.find((color) => color.flags === flags)!;
      expect(pixel.alpha, name).toBe(255);
      for (let channel = 0; channel < 3; channel++)
        expect(
          Math.abs(
            pixel.rgb[channel] -
              (normal[channel] * (1 - strength) + target[channel] * 255 * strength)
          ),
          name
        ).toBeLessThanOrEqual(2);
    }
    const brightness = (rgb: number[]) => rgb.reduce((sum, channel) => sum + channel, 0);
    const locked = brightness(colors.find((color) => color.flags === 16)!.rgb) / brightness(normal);
    const tsumogiri =
      brightness(colors.find((color) => color.flags === 32)!.rgb) / brightness(normal);
    expect(locked, name).toBeGreaterThan(0.75);
    expect(locked, name).toBeLessThan(0.85);
    expect(tsumogiri, name).toBeGreaterThan(0.85);
    expect(tsumogiri, name).toBeLessThan(0.99);
  }
});
