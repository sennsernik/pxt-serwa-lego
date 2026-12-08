//% weight=100 color=#DF6721 icon="\uf013" block="Serwa LEGO"
//% groups='["Serwo 270° (szare)", "Serwo 360° (pomarańczowe)", "Czujniki micro:bit", "STOP i silniki DC"]'
namespace serwaLego {
    const PCA9685_ADDRESS = 0x40
    const MODE1 = 0x00
    const PRESCALE = 0xFE
    const LED0_ON_L = 0x06

    let initialized = false
    // Zapamiętane kąty dla portów S8..S1 (kanały 8..15), domyślnie środek zakresu
    let aktualnyKat: number[] = [135, 135, 135, 135, 135, 135, 135, 135]

    export enum PortSerwa {
        S1 = 15,
        S2 = 14,
        S3 = 13,
        S4 = 12,
        S5 = 11,
        S6 = 10,
        S7 = 9,
        S8 = 8
    }

    export enum PortSilnika {
        M1 = 1,
        M2 = 2,
        M3 = 3,
        M4 = 4
    }

    export enum Kierunek {
        //% block="w prawo"
        Prawo = -1,
        //% block="w lewo"
        Lewo = 1
    }

    export enum TempoRuchu {
        //% block="wolno"
        Wolno = 25,
        //% block="średnio"
        Srednio = 12,
        //% block="szybko"
        Szybko = 5
    }

    function i2cWrite(addr: number, reg: number, value: number) {
        let buf = pins.createBuffer(2)
        buf[0] = reg
        buf[1] = value
        pins.i2cWriteBuffer(addr, buf)
    }

    function i2cRead(addr: number, reg: number): number {
        pins.i2cWriteNumber(addr, reg, NumberFormat.UInt8BE)
        return pins.i2cReadNumber(addr, NumberFormat.UInt8BE)
    }

    function setFreq(freq: number): void {
        let prescaleval = 25000000
        prescaleval /= 4096
        prescaleval /= freq
        prescaleval -= 1
        let prescale = Math.floor(prescaleval)
        let oldmode = i2cRead(PCA9685_ADDRESS, MODE1)
        let newmode = (oldmode & 0x7F) | 0x10
        i2cWrite(PCA9685_ADDRESS, MODE1, newmode)
        i2cWrite(PCA9685_ADDRESS, PRESCALE, prescale)
        i2cWrite(PCA9685_ADDRESS, MODE1, oldmode)
        control.waitMicros(5000)
        i2cWrite(PCA9685_ADDRESS, MODE1, oldmode | 0xa1)
    }

    function initPCA9685(): void {
        i2cWrite(PCA9685_ADDRESS, MODE1, 0x00)
        setFreq(50)
        initialized = true
    }

    function setPwm(channel: number, on: number, off: number): void {
        if (channel < 0 || channel > 15) return
        let buf = pins.createBuffer(5)
        buf[0] = LED0_ON_L + 4 * channel
        buf[1] = on & 0xff
        buf[2] = (on >> 8) & 0xff
        buf[3] = off & 0xff
        buf[4] = (off >> 8) & 0xff
        pins.i2cWriteBuffer(PCA9685_ADDRESS, buf)
    }

    function ograniczKat(kat: number): number {
        kat = Math.round(kat)
        if (kat < 0) return 0
        if (kat > 270) return 270
        return kat
    }

    // ================= SERWO 270° (SZARE) =================

    /**
     * Ustawia kąt szarego serwa Geekservo 270° (0°–270°).
     */
    //% group="Serwo 270° (szare)"
    //% blockId=serwalego_kat270
    //% block="serwo 270° %port ustaw kąt %kat °"
    //% kat.min=0 kat.max=270 kat.defl=135
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=4
    //% weight=100
    export function ustawKat270(port: PortSerwa, kat: number): void {
        if (!initialized) initPCA9685()
        kat = ograniczKat(kat)
        let idx = port - 8
        if (idx >= 0 && idx <= 7) {
            aktualnyKat[idx] = kat
        }
        let v_us = Math.round(kat * 2000 / 270 + 500)
        let value = Math.round(v_us * 4096 / 20000)
        setPwm(port, 0, value)
    }

    /**
     * Obraca szare serwo 270° o zadaną liczbę stopni (np. 5 lub -5).
     */
    //% group="Serwo 270° (szare)"
    //% blockId=serwalego_obroc270
    //% block="serwo 270° %port obróć o %delta °"
    //% delta.min=-270 delta.max=270 delta.defl=5
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=4
    //% weight=95
    export function obroc270(port: PortSerwa, delta: number): void {
        let idx = port - 8
        if (idx < 0 || idx > 7) return
        ustawKat270(port, aktualnyKat[idx] + delta)
    }

    /**
     * Płynnie przesuwa serwo 270° do wybranego kąta bez szarpania.
     */
    //% group="Serwo 270° (szare)"
    //% blockId=serwalego_plynnie270
    //% block="serwo 270° %port jedź płynnie do %cel ° %tempo"
    //% cel.min=0 cel.max=270 cel.defl=135
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=4
    //% weight=90
    export function jedzPlynnie270(port: PortSerwa, cel: number, tempo: TempoRuchu): void {
        let idx = port - 8
        if (idx < 0 || idx > 7) return
        cel = ograniczKat(cel)
        let kat = Math.round(aktualnyKat[idx])
        if (kat == cel) {
            ustawKat270(port, cel)
            return
        }
        let krok = cel > kat ? 1 : -1
        while (kat != cel) {
            kat += krok
            ustawKat270(port, kat)
            basic.pause(tempo)
        }
    }

    /**
     * Płynnie przesuwa dwa serwa 270° w tym samym czasie (np. dwuskrzydłowa brama lub dwie ręce).
     */
    //% group="Serwo 270° (szare)"
    //% blockId=serwalego_plynnie_dwa
    //% block="serwa razem: %port1 do %cel1 ° i %port2 do %cel2 ° %tempo"
    //% cel1.min=0 cel1.max=270 cel1.defl=135
    //% cel2.min=0 cel2.max=270 cel2.defl=135
    //% port1.fieldEditor="gridpicker" port1.fieldOptions.columns=4
    //% port2.fieldEditor="gridpicker" port2.fieldOptions.columns=4
    //% inlineInputMode=inline
    //% weight=85
    export function jedzPlynnieDwa(port1: PortSerwa, cel1: number, port2: PortSerwa, cel2: number, tempo: TempoRuchu): void {
        let idx1 = port1 - 8
        let idx2 = port2 - 8
        if (idx1 < 0 || idx1 > 7 || idx2 < 0 || idx2 > 7) return
        cel1 = ograniczKat(cel1)
        cel2 = ograniczKat(cel2)
        let start1 = Math.round(aktualnyKat[idx1])
        let start2 = Math.round(aktualnyKat[idx2])
        let kroki = Math.max(Math.abs(cel1 - start1), Math.abs(cel2 - start2))
        if (kroki == 0) {
            ustawKat270(port1, cel1)
            ustawKat270(port2, cel2)
            return
        }
        for (let i = 1; i <= kroki; i++) {
            let k1 = Math.round(start1 + (cel1 - start1) * i / kroki)
            let k2 = Math.round(start2 + (cel2 - start2) * i / kroki)
            ustawKat270(port1, k1)
            ustawKat270(port2, k2)
            basic.pause(tempo)
        }
    }

    /**
     * Wykonuje serię machnięć wokół aktualnej pozycji serwa 270°.
     */
    //% group="Serwo 270° (szare)"
    //% blockId=serwalego_machaj270
    //% block="serwo 270° %port pomachaj %razy razy (zakres %zakres °)"
    //% razy.min=1 razy.max=10 razy.defl=3
    //% zakres.min=5 zakres.max=120 zakres.defl=30
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=4
    //% weight=80
    export function pomachaj270(port: PortSerwa, razy: number, zakres: number): void {
        let idx = port - 8
        if (idx < 0 || idx > 7) return
        let baza = aktualnyKat[idx]
        for (let i = 0; i < razy; i++) {
            jedzPlynnie270(port, baza + zakres, TempoRuchu.Szybko)
            jedzPlynnie270(port, baza - zakres, TempoRuchu.Szybko)
        }
        jedzPlynnie270(port, baza, TempoRuchu.Szybko)
    }

    /**
     * Zwraca ostatnio ustawiony kąt serwa 270° (0–270).
     */
    //% group="Serwo 270° (szare)"
    //% blockId=serwalego_odczyt270
    //% block="aktualny kąt serwa %port"
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=4
    //% weight=75
    export function pobierzKat270(port: PortSerwa): number {
        let idx = port - 8
        if (idx < 0 || idx > 7) return 0
        return aktualnyKat[idx]
    }

    // ================= SERWO 360° (POMARAŃCZOWE) =================

    /**
     * Uruchamia pomarańczowe serwo 360° (praca ciągła) z wybraną prędkością (0–100).
     */
    //% group="Serwo 360° (pomarańczowe)"
    //% blockId=serwalego_krec360
    //% block="serwo 360° %port kręć %kierunek prędkość %predkosc"
    //% predkosc.min=0 predkosc.max=100 predkosc.defl=50
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=4
    //% kierunek.fieldEditor="gridpicker" kierunek.fieldOptions.columns=2
    //% weight=70
    export function krec360(port: PortSerwa, kierunek: Kierunek, predkosc: number): void {
        if (!initialized) initPCA9685()
        if (predkosc <= 0) {
            setPwm(port, 0, 0)
            return
        }
        if (predkosc > 100) predkosc = 100
        let v_us = Math.round(1500 + kierunek * (predkosc * 10))
        let value = Math.round(v_us * 4096 / 20000)
        setPwm(port, 0, value)
    }

    /**
     * Kręci serwem 360° przez wybrany czas w milisekundach, a potem je zatrzymuje.
     */
    //% group="Serwo 360° (pomarańczowe)"
    //% blockId=serwalego_krec360_czas
    //% block="serwo 360° %port kręć %kierunek prędkość %predkosc przez %czasMs ms"
    //% predkosc.min=0 predkosc.max=100 predkosc.defl=50
    //% czasMs.min=100 czasMs.max=10000 czasMs.defl=1000
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=4
    //% kierunek.fieldEditor="gridpicker" kierunek.fieldOptions.columns=2
    //% inlineInputMode=inline
    //% weight=65
    export function krec360Przez(port: PortSerwa, kierunek: Kierunek, predkosc: number, czasMs: number): void {
        krec360(port, kierunek, predkosc)
        basic.pause(czasMs)
        zatrzymaj(port)
    }

    // ================= CZUJNIKI MICRO:BIT =================

    /**
     * Włóż w pętlę „zawsze": przechył płytki w lewo/prawo steruje kątem serwa 270°.
     */
    //% group="Czujniki micro:bit"
    //% blockId=serwalego_przechyl270
    //% block="serwo 270° %port podążaj za przechyłem płytki"
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=4
    //% weight=60
    export function sterujPrzechylem270(port: PortSerwa): void {
        let przechyl = input.rotation(Rotation.Roll)
        if (przechyl < -75) przechyl = -75
        if (przechyl > 75) przechyl = 75
        let kat = Math.round((przechyl + 75) * 270 / 150)
        ustawKat270(port, kat)
    }

    /**
     * Włóż w pętlę „zawsze": przechył płytki w lewo/prawo kręci serwem 360°, a poziom zatrzymuje.
     */
    //% group="Czujniki micro:bit"
    //% blockId=serwalego_przechyl360
    //% block="serwo 360° %port kręć od przechyłu płytki"
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=4
    //% weight=55
    export function sterujPrzechylem360(port: PortSerwa): void {
        let przechyl = input.rotation(Rotation.Roll)
        if (Math.abs(przechyl) < 15) {
            zatrzymaj(port)
            return
        }
        let wychylenie = Math.min(Math.abs(przechyl), 75)
        let predkosc = Math.round((wychylenie - 15) * 90 / 60 + 10)
        let kier = przechyl > 0 ? Kierunek.Prawo : Kierunek.Lewo
        krec360(port, kier, predkosc)
    }

    /**
     * Włóż w pętlę „zawsze": mikrofon micro:bit V2 wychyla serwo 270° zależnie od głośności.
     */
    //% group="Czujniki micro:bit"
    //% blockId=serwalego_glos270
    //% block="serwo 270° %port reaguj na głośność"
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=4
    //% weight=50
    export function sterujGlosem270(port: PortSerwa): void {
        let glos = input.soundLevel()
        let kat = Math.round(glos * 270 / 255)
        ustawKat270(port, kat)
    }

    // ================= STOP I SILNIKI DC =================

    /**
     * Zatrzymuje wybrane serwo (wyłącza sygnał PWM).
     */
    //% group="STOP i silniki DC"
    //% blockId=serwalego_stop
    //% block="serwo %port zatrzymaj"
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=4
    //% weight=40
    export function zatrzymaj(port: PortSerwa): void {
        if (!initialized) initPCA9685()
        setPwm(port, 0, 0)
    }

    /**
     * Zatrzymuje wszystkie serwa (S1–S8) i silniki DC (M1–M4) na płytce DFRobot.
     */
    //% group="STOP i silniki DC"
    //% blockId=serwalego_stop_all
    //% block="zatrzymaj wszystko (serwa i silniki)"
    //% weight=35
    export function zatrzymajWszystkie(): void {
        if (!initialized) initPCA9685()
        for (let ch = 0; ch < 16; ch++) {
            setPwm(ch, 0, 0)
        }
    }

    /**
     * Uruchamia zwykły silnik DC (M1–M4 na płytce DFRobot) z prędkością 0–100%.
     */
    //% group="STOP i silniki DC"
    //% blockId=serwalego_dc_run
    //% block="silnik DC %port kręć %kierunek prędkość %predkosc %"
    //% predkosc.min=0 predkosc.max=100 predkosc.defl=50
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=2
    //% kierunek.fieldEditor="gridpicker" kierunek.fieldOptions.columns=2
    //% weight=30
    export function silnikDC(port: PortSilnika, kierunek: Kierunek, predkosc: number): void {
        if (!initialized) initPCA9685()
        if (predkosc <= 0) {
            zatrzymajSilnikDC(port)
            return
        }
        if (predkosc > 100) predkosc = 100
        let pwm = Math.round(predkosc * 4095 / 100)
        let pn = (4 - port) * 2
        let pp = (4 - port) * 2 + 1
        if (kierunek == Kierunek.Lewo) {
            setPwm(pp, 0, pwm)
            setPwm(pn, 0, 0)
        } else {
            setPwm(pp, 0, 0)
            setPwm(pn, 0, pwm)
        }
    }

    /**
     * Zatrzymuje wybrany silnik DC (M1–M4).
     */
    //% group="STOP i silniki DC"
    //% blockId=serwalego_dc_stop
    //% block="silnik DC %port zatrzymaj"
    //% port.fieldEditor="gridpicker" port.fieldOptions.columns=2
    //% weight=25
    export function zatrzymajSilnikDC(port: PortSilnika): void {
        if (!initialized) initPCA9685()
        let pn = (4 - port) * 2
        let pp = (4 - port) * 2 + 1
        setPwm(pp, 0, 0)
        setPwm(pn, 0, 0)
    }
}