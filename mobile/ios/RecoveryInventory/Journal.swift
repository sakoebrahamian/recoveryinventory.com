import UIKit
import WebKit
import UserNotifications
import LocalAuthentication
import Security

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let journal = Journal()
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let screen = scene as? UIWindowScene else { return }
        let w = UIWindow(windowScene: screen)
        w.rootViewController = journal
        window = w
        w.makeKeyAndVisible()
    }
    func sceneWillResignActive(_ scene: UIScene) { journal.cover() }
    func sceneDidEnterBackground(_ scene: UIScene) { journal.background() }
    func sceneDidBecomeActive(_ scene: UIScene) { journal.resume() }
}

private enum Failure: Error { case invalid }
private let origin = "https://recoveryinventory.com"
private let allowed: Set<String> = [
    "account/me", "account/password/login", "account/create", "account/recover",
    "account/email/start", "account/email/verify", "account/logout", "account/deletion",
    "inventories", "step4-workbooks", "reflections", "inventory-guide",
    "account/password", "analytics/step10", "contact", "contact/inbox", "contact/updates",
    "contact/reply", "site-analytics/report", "site-analytics/usernames",
    "site-analytics/stripe"
]

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) { completionHandler(nil) }
}

// No browser cookies or persistent URL cache. Keep credentials outside the web content.
private enum Vault {
    static var query: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "com.recoveryinventory.mobile",
         kSecAttrAccount as String: "session-v1"]
    }

    static func token() throws -> String? {
        var read = query
        read[kSecReturnData as String] = true
        var value: CFTypeRef?
        let status = SecItemCopyMatching(read as CFDictionary, &value)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let data = value as? Data else { throw Failure.invalid }
        return String(data: data, encoding: .utf8)
    }

    static func set(_ token: String?) throws {
        let status = SecItemDelete(query as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else { throw Failure.invalid }
        if let token = token {
            var item = query
            item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            item[kSecValueData as String] = Data(token.utf8)
            guard SecItemAdd(item as CFDictionary, nil) == errSecSuccess else { throw Failure.invalid }
        }
    }

    static func location() throws -> URL {
        var url = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                              appropriateFor: nil, create: true)
        var options = URLResourceValues()
        options.isExcludedFromBackup = true
        try url.setResourceValues(options)
        return url.appendingPathComponent("check-in")
    }
}

final class Journal: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private var browser: WKWebView!
    private let lockView = UIView()
    private let lockLogo = UIImageView()
    private let lockTitle = UILabel()
    private let lockButton = UIButton(type: .system)
    private let passwordButton = UIButton(type: .system)
    private let settings = UserDefaults.standard
    private var locked = false
    private var handlingAuth = false
    private var autoPrompted = false
    private var leftAt: Date?
    private var navigating = true
    private var chrome: [String: Any] = [:]
    private var darkChrome = false
    override var preferredStatusBarStyle: UIStatusBarStyle { darkChrome ? .lightContent : .darkContent }
    private lazy var http: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.httpCookieStorage = nil
        config.urlCache = nil
        config.timeoutIntervalForRequest = 35
        return URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
    }()

    override func viewDidLoad() {
        super.viewDidLoad()
        if !settings.bool(forKey: "installed") {
            do { try Vault.set(nil); settings.set(true, forKey: "installed") }
            catch {
                let error = UILabel(frame: view.bounds)
                error.numberOfLines = 0
                error.textAlignment = .center
                error.text = "Unlock the device and reopen the journal."
                view.addSubview(error)
                return
            }
        }
        if let saved = settings.string(forKey: "chrome"),
           let parsed = try? JSONSerialization.jsonObject(with: Data(saved.utf8)) as? [String: Any] { chrome = parsed }
        locked = lockEnabled()
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(self, name: "RI")
        browser = WKWebView(frame: .zero, configuration: config)
        browser.navigationDelegate = self
        browser.uiDelegate = self
        // Long-pressing a link shows a web preview. This is an app, so open nothing extra.
        browser.allowsLinkPreview = false
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        buildLockScreen()
        for child in [browser as UIView, lockView] {
            view.addSubview(child)
            child.translatesAutoresizingMaskIntoConstraints = false
            let top = child === lockView ? view.topAnchor : view.safeAreaLayoutGuide.topAnchor
            let bottom = child === lockView ? view.bottomAnchor : view.safeAreaLayoutGuide.bottomAnchor
            let leading = child === lockView ? view.leadingAnchor : view.safeAreaLayoutGuide.leadingAnchor
            let trailing = child === lockView ? view.trailingAnchor : view.safeAreaLayoutGuide.trailingAnchor
            NSLayoutConstraint.activate([
                child.topAnchor.constraint(equalTo: top), child.bottomAnchor.constraint(equalTo: bottom),
                child.leadingAnchor.constraint(equalTo: leading), child.trailingAnchor.constraint(equalTo: trailing)
            ])
        }
        applyChrome()
        cover()
        loadJournal()
    }

    private func loadJournal() {
        guard let url = Bundle.main.url(forResource: "index", withExtension: "html"),
              let document = try? String(contentsOf: url, encoding: .utf8) else { return }
        navigating = true
        browser.loadHTMLString(document, baseURL: URL(string: origin + "/"))
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard frame.isMainFrame, presentedViewController == nil else { completionHandler(false); return }
        let dialog = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        dialog.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        dialog.addAction(UIAlertAction(title: "Continue", style: .default) { _ in completionHandler(true) })
        present(dialog, animated: true)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { loadJournal() }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let allow = navigating && action.navigationType == .other && action.targetFrame?.isMainFrame == true
        navigating = false
        decisionHandler(allow ? .allow : .cancel)
    }

    // The app switcher shows only the logo. The lock controls appear when the journal is locked.
    func cover() { browser?.isHidden = true; lockView.isHidden = false; showLockControls() }
    func background() { leftAt = Date(); autoPrompted = false; cover() }
    func resume() {
        // Leaving briefly (to share, save a PDF or open a link) does not lock the journal again.
        if let left = leftAt, Date().timeIntervalSince(left) > 60, lockEnabled() { locked = true }
        leftAt = nil
        browser?.isHidden = locked
        lockView.isHidden = !locked
        showLockControls()
        if locked {
            // Ask for Face ID or Touch ID right away, once each time the app opens.
            if !autoPrompted && !handlingAuth { autoPrompted = true; unlock() }
        } else { browser?.evaluateJavaScript("window.riResume?.()") }
    }

    // The lock only guards a signed-in journal. Signed-out screens hold nothing private.
    private func lockEnabled() -> Bool { settings.bool(forKey: "lock") && (try? Vault.token()) != nil }
    private func showLockControls() {
        for control in [lockTitle as UIView, lockButton, passwordButton] { control.isHidden = !locked }
    }

    @objc private func unlock() {
        guard locked else { return }
        authenticate { ok in if ok { self.locked = false; self.resume() } }
    }
    @objc private func passwordInstead() { browser?.evaluateJavaScript("window.riPasswordInstead?.()") }

    private func buildLockScreen() {
        lockLogo.image = UIImage(named: "Logo")
        lockLogo.contentMode = .scaleAspectFit
        lockLogo.accessibilityLabel = "Recovery Inventory"
        lockTitle.font = UIFont(name: "Georgia", size: 24) ?? .systemFont(ofSize: 24)
        lockTitle.numberOfLines = 0
        lockTitle.textAlignment = .center
        lockButton.titleLabel?.font = .boldSystemFont(ofSize: 17)
        lockButton.layer.cornerRadius = 27
        lockButton.addTarget(self, action: #selector(unlock), for: .touchUpInside)
        passwordButton.titleLabel?.font = .systemFont(ofSize: 15)
        passwordButton.titleLabel?.numberOfLines = 0
        passwordButton.titleLabel?.textAlignment = .center
        passwordButton.addTarget(self, action: #selector(passwordInstead), for: .touchUpInside)
        let stack = UIStackView(arrangedSubviews: [lockLogo, lockTitle, lockButton, passwordButton])
        stack.axis = .vertical
        stack.alignment = .center
        stack.spacing = 24
        stack.setCustomSpacing(32, after: lockTitle)
        stack.setCustomSpacing(10, after: lockButton)
        stack.translatesAutoresizingMaskIntoConstraints = false
        lockView.addSubview(stack)
        NSLayoutConstraint.activate([
            lockLogo.widthAnchor.constraint(equalToConstant: 84), lockLogo.heightAnchor.constraint(equalToConstant: 84),
            lockButton.widthAnchor.constraint(equalToConstant: 280), lockButton.heightAnchor.constraint(equalToConstant: 54),
            stack.centerXAnchor.constraint(equalTo: lockView.centerXAnchor),
            stack.centerYAnchor.constraint(equalTo: lockView.centerYAnchor),
            stack.leadingAnchor.constraint(greaterThanOrEqualTo: lockView.leadingAnchor, constant: 32),
            stack.trailingAnchor.constraint(lessThanOrEqualTo: lockView.trailingAnchor, constant: -32)
        ])
    }

    private func color(_ key: String, _ fallback: UIColor) -> UIColor {
        guard let hex = chrome[key] as? String, hex.count == 7, hex.hasPrefix("#"),
              let value = UInt32(hex.dropFirst(), radix: 16) else { return fallback }
        return UIColor(red: CGFloat((value >> 16) & 255) / 255, green: CGFloat((value >> 8) & 255) / 255,
                       blue: CGFloat(value & 255) / 255, alpha: 1)
    }

    // Match the status bar, the edges of the screen and the lock screen to the theme chosen in the app.
    private func applyChrome() {
        let paper = color("paper", UIColor(red: 0.965, green: 0.949, blue: 0.918, alpha: 1))
        let ink = color("ink", UIColor(red: 0.090, green: 0.247, blue: 0.227, alpha: 1))
        darkChrome = chrome["dark"] as? Bool ?? false
        view.backgroundColor = paper
        lockView.backgroundColor = paper
        lockTitle.textColor = ink
        lockTitle.text = chrome["locked"] as? String ?? "Your journal is locked"
        lockButton.backgroundColor = ink
        lockButton.setTitleColor(paper, for: .normal)
        lockButton.setTitle(chrome["unlock"] as? String ?? "Unlock", for: .normal)
        passwordButton.setTitleColor(ink, for: .normal)
        passwordButton.setTitle(chrome["password"] as? String ?? "Sign out and log in with password", for: .normal)
        lockView.semanticContentAttribute = (chrome["rtl"] as? Bool ?? false) ? .forceRightToLeft : .forceLeftToRight
        overrideUserInterfaceStyle = darkChrome ? .dark : .light
        setNeedsStatusBarAppearanceUpdate()
    }

    // What this device can use to unlock: Face ID, Touch ID, only the passcode, or nothing.
    private func biometry() -> String {
        let context = LAContext()
        var error: NSError?
        if context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) {
            switch context.biometryType {
            case .faceID: return "face"
            case .touchID: return "touch"
            default: return "biometric"
            }
        }
        return context.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) ? "passcode" : "none"
    }

    private func authenticate(_ accept: @escaping (Bool) -> Void) {
        guard !handlingAuth else { accept(false); return }
        handlingAuth = true
        let auth = LAContext()
        let reason = chrome["reason"] as? String ?? "Open your private journal"
        auth.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { ok, _ in
            DispatchQueue.main.async { self.handlingAuth = false; accept(ok) }
        }
    }

    private func request(_ path: String, _ body: String?) async throws -> [String: Any] {
        guard let route = path.components(separatedBy: "?").first, allowed.contains(route),
              let url = URL(string: origin + "/api/" + path), url.host == "recoveryinventory.com"
        else { throw Failure.invalid }
        var req = URLRequest(url: url)
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        req.setValue(origin, forHTTPHeaderField: "Origin")
        if let token = try Vault.token() { req.setValue("ri_session=" + token, forHTTPHeaderField: "Cookie") }
        if let json = body {
            req.httpMethod = "POST"
            req.httpBody = Data(json.utf8)
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        let (data, response) = try await http.data(for: req)
        guard let res = response as? HTTPURLResponse, res.mimeType == "application/json",
              let result = try JSONSerialization.jsonObject(with: data) as? [String:Any] else { throw Failure.invalid }
        if (200...299).contains(res.statusCode),
           let raw = res.value(forHTTPHeaderField: "Set-Cookie"),
           let cookie = HTTPCookie.cookies(withResponseHeaderFields: ["Set-Cookie": raw], for: url)
            .first(where: { $0.name == "ri_session" && $0.isSecure && !$0.value.isEmpty }) {
            try Vault.set(cookie.value)
        }
        return ["status":res.statusCode, "body":result]
    }

    private func alarm(_ time: String) async throws {
        let center = UNUserNotificationCenter.current()
        if time.isEmpty {
            center.removePendingNotificationRequests(withIdentifiers: ["daily"])
        } else {
            let pieces = time.split(separator: ":").compactMap { Int($0) }
            guard pieces.count == 2, (0...23).contains(pieces[0]), (0...59).contains(pieces[1]),
                  try await center.requestAuthorization(options: [.alert,.sound]) else { throw Failure.invalid }
            let content = UNMutableNotificationContent()
            content.title = "A moment for yourself"
            content.body = "Your daily check-in is ready."
            let when = DateComponents(hour: pieces[0], minute: pieces[1])
            let trigger = UNCalendarNotificationTrigger(dateMatching: when, repeats: true)
            try await center.add(UNNotificationRequest(identifier: "daily", content: content, trigger: trigger))
        }
        settings.set(time, forKey: "alarm")
    }

    private func share(_ item: Any, temporary: URL? = nil) throws {
        guard presentedViewController == nil else { throw Failure.invalid }
        let sheet = UIActivityViewController(activityItems: [item], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        sheet.completionWithItemsHandler = { _,_,_,_ in
            if let url = temporary { try? FileManager.default.removeItem(at: url) }
        }
        present(sheet, animated: true)
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.webView === browser,
              let raw = message.body as? String,
              let args = try? JSONSerialization.jsonObject(with: Data(raw.utf8)) as? [String:Any],
              let id = args["id"] as? Int, let op = args["op"] as? String else { return }
        let value = args["value"] as? String ?? ""
        func respond(_ answer: [String:Any]) {
            guard let data = try? JSONSerialization.data(withJSONObject:answer) else { return }
            self.browser.evaluateJavaScript("window.riReply?.(" + String(id) + ",'" + data.base64EncodedString() + "')")
        }
        Task { @MainActor in
            do {
                var out: Any = true
                switch op {
                case "config":
                    out = ["prefs": settings.string(forKey: "prefs") ?? "{}", "hasSession": try Vault.token() != nil,
                           "alarm": settings.string(forKey: "alarm") ?? "", "lock":settings.bool(forKey: "lock"),
                           "biometry": biometry(), "platform": "ios"] as [String:Any]
                case "chrome":
                    guard let parsed = try JSONSerialization.jsonObject(with: Data(value.utf8)) as? [String: Any]
                    else { throw Failure.invalid }
                    chrome = parsed
                    settings.set(value, forKey: "chrome")
                    applyChrome()
                case "signedOut":
                    // Leave the lock screen only once this device holds no session.
                    guard try Vault.token() == nil else { throw Failure.invalid }
                    locked = false
                    resume()
                case "prefs": settings.set(value, forKey: "prefs")
                case "read":
                    let url = try Vault.location()
                    out = FileManager.default.fileExists(atPath: url.path) ? try String(contentsOf: url, encoding:.utf8) : ""
                case "write":
                    let url = try Vault.location()
                    if value.isEmpty {
                        if FileManager.default.fileExists(atPath:url.path) { try FileManager.default.removeItem(at:url) }
                    } else { try Data(value.utf8).write(to:url,options:[.atomic,.completeFileProtection]) }
                case "api":
                    out = try await request(args["path"] as? String ?? "", args["body"] as? String)
                case "forget": try Vault.set(nil)
                case "lock":
                    authenticate { ok in
                        if ok { self.settings.set(value == "on", forKey: "lock") }
                        respond(ok ? ["result":true] : ["error":true])
                    }
                    return
                case "alarm": try await alarm(value)
                case "external":
                    let hosts = ["recoveryinventory.com","www.aa.org","na.org","al-anon.org","12steps.io","innerascent.app"]
                    guard let url = URL(string:value),
                          value == "mailto:support@recoveryinventory.com" ||
                          value == "https://developers.openai.com/api/docs/guides/your-data" ||
                          value == "https://heycatch.ai/privacy" ||
                          (url.scheme == "https" && url.user == nil && url.port == nil && hosts.contains(url.host ?? ""))
                    else { throw Failure.invalid }
                    out = await UIApplication.shared.open(url)
                case "copy":
                    UIPasteboard.general.setItems([["public.utf8-plain-text":value]],
                        options: [.localOnly:true, .expirationDate:Date().addingTimeInterval(120)])
                case "printPage":
                    let job = UIPrintInteractionController.shared
                    job.printFormatter = browser.viewPrintFormatter()
                    let anchor = CGRect(x:view.bounds.midX,y:view.bounds.midY,width:1,height:1)
                    let didOpen = job.present(from:anchor,in:view,animated:true) { job, _, _ in
                        job.printFormatter = nil
                        respond(["result":true])
                    }
                    if !didOpen { throw Failure.invalid }
                    return
                case "document", "sharePDF":
                    let extensions = ["application/pdf":"pdf","image/png":"png","text/plain":"txt"]
                    guard let mime=args["mime"] as? String, let ext=extensions[mime],
                          op != "sharePDF" || mime == "application/pdf",
                          value.utf8.count<=24000000, let data=Data(base64Encoded:value)
                    else { throw Failure.invalid }
                    let file=FileManager.default.temporaryDirectory.appendingPathComponent("Journal-"+UUID().uuidString+"."+ext)
                    try data.write(to:file,options:[.atomic,.completeFileProtection])
                    do { try share(file,temporary:file) }
                    catch { try? FileManager.default.removeItem(at:file); throw error }
                case "share": try share(value)
                default: throw Failure.invalid
                }
                respond(["result":out])
            } catch { respond(["error":true]) }
        }
    }
}
