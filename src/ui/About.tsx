export function About() {
  return (
    <footer className="about">
      <div className="about-columns">
        <section>
          <h2>How to play</h2>
          <p>
            Knock the ball into the other goal. The whole ball has to cross the line, under the bar. Run into the ball to
            drive it low, or jump into it to lift it.
          </p>
          <p>
            Three seconds standing in your own goal gives a goal away. A bar on the ground shows the time you have left. You
            can turn this rule off.
          </p>
          <table>
            <thead>
              <tr>
                <th scope="col">Slime</th>
                <th scope="col">Move</th>
                <th scope="col">Jump</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">1 player</th>
                <td>A D or ← →</td>
                <td>W, ↑ or Space</td>
              </tr>
              <tr>
                <th scope="row">Left of 2</th>
                <td>A D</td>
                <td>W</td>
              </tr>
              <tr>
                <th scope="row">Right of 2</th>
                <td>← → or J L</td>
                <td>↑ or I</td>
              </tr>
            </tbody>
          </table>
          <p>P or Esc pauses. On a phone or tablet, use the buttons on the screen. Two people can share it.</p>
        </section>
        <section>
          <h2>Slime Cup</h2>
          <p>
            Eight teams, three knockout rounds. Rivals start one level below the one you pick and finish one above it. A
            draw goes to a golden goal. Your cup is saved on this device, so you can come back to it.
          </p>
          <h2>Credits and history</h2>
          <p>
            Slime Soccer was created by Quin Pendragon. This is an independent remake by Ron Picard.
          </p>
          <p>
            It belongs to the “slime sports” wave of early 2000s browser games, alongside titles like Slime Volleyball. They
            spread through arcade portals and became staples of school computer labs, passed around by URL and played in short
            bursts between classes. When browsers dropped the old plug-ins, slime games lived on through archives, emulators
            and remakes like this one.
          </p>
          <p>
            <a href="https://github.com/ronpicard/slime-soccer-remake-web-app">Source code on GitHub</a>
          </p>
        </section>
      </div>
    </footer>
  )
}
