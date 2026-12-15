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
    "contact/reply", "site-analytics/report", "site-analytics/usernames"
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
    private var coverButton = UIButton(type: .system)
    private let settings = UserDefaults.standard
    private var locked = false
    private var handlingAuth = false
    private var navigating = true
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
        locked = settings.bool(forKey: "lock")
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(self, name: "RI")
        browser = WKWebView(frame: .zero, configuration: config)
        browser.navigationDelegate = self
        browser.uiDelegate = self
        view.backgroundColor = .systemBackground
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        coverButton.backgroundColor = .systemBackground
        coverButton.setTitle("Unlock journal", for: .normal)
        coverButton.addTarget(self, action: #selector(unlock), for: .touchUpInside)
        for child in [browser as UIView, coverButton] {
            view.addSubview(child)
            child.translatesAutoresizingMaskIntoConstraints = false
            let g = child === coverButton ? view.layoutMarginsGuide : view.safeAreaLayoutGuide
            NSLayoutConstraint.activate([
                child.topAnchor.constraint(equalTo: g.topAnchor), child.bottomAnchor.constraint(equalTo: g.bottomAnchor),
                child.leadingAnchor.constraint(equalTo: g.leadingAnchor), child.trailingAnchor.constraint(equalTo: g.trailingAnchor)
            ])
        }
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

    func cover() { browser?.isHidden = true; coverButton.isHidden = false }
    func background() { if settings.bool(forKey: "lock") { locked = true }; cover() }
    func resume() {
        browser?.isHidden = locked
        coverButton.isHidden = !locked
        if !locked { browser?.evaluateJavaScript("window.riResume?.()") }
    }

    @objc private func unlock() {
        guard locked else { return }
        authenticate { ok in if ok { self.locked = false; self.resume() } }
    }

    private func authenticate(_ accept: @escaping (Bool) -> Void) {
        guard !handlingAuth else { accept(false); return }
        handlingAuth = true
        let auth = LAContext()
        auth.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Open your private journal") { ok, _ in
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
                           "alarm": settings.string(forKey: "alarm") ?? "", "lock":settings.bool(forKey: "lock")] as [String:Any]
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
