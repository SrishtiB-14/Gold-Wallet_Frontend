package com.digitalgoldvault.frontend.controller;

import org.springframework.stereotype.Controller;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Controller
public class MainController {
    private final String backendBaseUrl;

    public MainController(@Value("${app.backend.base-url}") String backendBaseUrl) {
        this.backendBaseUrl = backendBaseUrl;
    }

    @GetMapping("/home")
    public String index() { return "redirect:/"; }

    @GetMapping("/modules/{member}")
    public String module(@PathVariable("member") String member, Model model) {
        String key = switch (member) {
            case "aravinth", "kavya", "srishti" -> "users";
            case "altamash" -> "branches";
            case "sonali" -> "vendors";
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        };
        String title = switch (key) {
            case "users" -> "Users";
            case "branches" -> "Vendor Branches";
            default -> "Vendors";
        };
        model.addAttribute("moduleKey", key);
        model.addAttribute("moduleTitle", title);
        model.addAttribute("memberName", Character.toUpperCase(member.charAt(0)) + member.substring(1));
        model.addAttribute("backendBaseUrl", backendBaseUrl);
        return "module";
    }

    @GetMapping("/modules/aravinth/users/{userId}/payments")
        public String paymentHistory(
            @PathVariable("userId") Integer userId, Model model) {

            model.addAttribute("userId", userId);

            model.addAttribute("member", "aravinth");

            model.addAttribute("backendBaseUrl",backendBaseUrl);

        return "payment-history";
        }

    
    @GetMapping("/modules/srishti/users/{userId}/gold")
        public String goldHoldings(@PathVariable("userId") Integer userId,Model model) {

        model.addAttribute("userId", userId);

        model.addAttribute("member", "srishti");

        model.addAttribute(
            "backendBaseUrl",
            backendBaseUrl
    );

    return "gold-holdings";
}



    @GetMapping("/modules/sonali/vendors/{vendorId}/branches")
        public String vendorDetails(@PathVariable("vendorId") Integer vendorId,Model model) {

            model.addAttribute("vendorId", vendorId);

            model.addAttribute("member", "sonali");

            model.addAttribute("backendBaseUrl",backendBaseUrl);

        return "vendor-details";
        }



    @GetMapping("/modules/altamash/branches/{branchId}/transactions")
        public String branchTransactions(@PathVariable("branchId") Integer branchId,Model model) {

            model.addAttribute("branchId", branchId);

            model.addAttribute("member", "altamash");

            model.addAttribute("backendBaseUrl",backendBaseUrl);

        return "branch-transactions";
    }



    @GetMapping("/modules/kavya/users/{userId}/physical-gold")
        public String physicalGoldHistory(@PathVariable("userId") Integer userId,Model model) {

            model.addAttribute("userId", userId);

            model.addAttribute("member", "kavya");

            model.addAttribute("backendBaseUrl",backendBaseUrl);

            return "physical-gold-history";
    }
}
    